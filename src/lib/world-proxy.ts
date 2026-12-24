import "server-only";
import { adminFetch, adminBackendConfigured } from "./admin-api";
import { controlBinding, setting } from "@/lib/runtime";
import type { Role } from "./roles";

export type WorldEnv = "staging" | "production" | "qa";

export function parseWorldEnv(raw: string | null): WorldEnv {
  if (raw === "production" || raw === "qa") return raw;
  return "staging";
}

export async function forwardToWorld({
  environment,
  path,
  method = "GET",
  actor,
  role,
  body,
}: {
  environment: WorldEnv;
  path: string;
  method?: "GET" | "POST";
  actor: string;
  role: Role;
  body?: string;
}): Promise<{ ok: true; response: Response; marker?: string } | { ok: false; status: number; error: string }> {
  if (!path.startsWith("/internal/admin/")) {
    return { ok: false, status: 400, error: "Endpoint inválido." };
  }

  if (environment === "qa") {
    if (!adminBackendConfigured()) {
      return { ok: false, status: 503, error: "Backend QA não conectado." };
    }
    try {
      const headers = new Headers({ "X-Admin-Actor": actor, "X-Arcana-Role": role, Accept: "application/json" });
      if (body) headers.set("Content-Type", "application/json");
      const response = await adminFetch(path, { method, headers, body });
      return { ok: true, response };
    } catch {
      return { ok: false, status: 503, error: "Backend QA indisponível." };
    }
  }

  const prod = environment === "production";
  const mode = setting("PRODUCTION_CONTROL_ENABLED");
  if (prod && mode !== "approved-production-v1" && mode !== "approved-read-only-v1") {
    return { ok: false, status: 503, error: "Controle do servidor oficial não habilitado." };
  }
  if (prod && mode === "approved-read-only-v1" && method === "POST") {
    return { ok: false, status: 403, error: "Produção em modo somente leitura." };
  }

  const marker = prod ? "production" : "playable-test";
  const origin = prod ? "https://arcana-production-control.invalid" : "https://arcana-stage-control.invalid";
  const binding = controlBinding(environment);
  const token = setting(prod ? "PRODUCTION_CONTROL_TOKEN" : "STAGING_CONTROL_TOKEN");

  if (!binding || !token || token.length < 32) {
    return { ok: false, status: 503, error: "Controle deste servidor indisponível." };
  }

  const rejectedCredentials = [
    prod ? "STAGING_CONTROL_TOKEN" : "PRODUCTION_CONTROL_TOKEN",
    "ARCANA_ADMIN_TOKEN",
    "STAGING_BETA_ADMIN_TOKEN",
    "STAGING_PRESENCE_TOKEN",
    "STAGING_DIRECTORY_TOKEN",
    "PRODUCTION_PRESENCE_TOKEN",
    "PRODUCTION_DIRECTORY_TOKEN",
    "ADMIN_SESSION_SECRET",
    "ADMIN_GOOGLE_CLIENT_SECRET",
  ];
  for (const key of rejectedCredentials) {
    if (setting(key) === token) {
      return { ok: false, status: 503, error: "Credencial de controle isolada não configurada." };
    }
  }

  try {
    const headers = new Headers({
      Authorization: "Bearer " + token,
      "X-Admin-Actor": actor,
      "X-Arcana-Role": role,
      Accept: "application/json",
      "X-Arcana-Control-Environment": marker,
    });
    if (body) headers.set("Content-Type", "application/json");

    if (prod && method === "POST") {
      const probe = await binding.fetch(
        new Request(origin + "/internal/admin/capabilities", {
          headers,
          redirect: "error",
          cache: "no-store",
          signal: AbortSignal.timeout(5000),
        })
      );
      if (!probe.ok || probe.headers.get("X-Arcana-Control-Environment") !== marker) {
        return { ok: false, status: 503, error: "Servidor oficial indisponível." };
      }
      const cap = (await probe.json()) as { environment?: string; role?: string; readOnly?: boolean };
      if (cap.environment !== marker || cap.role !== role || cap.readOnly !== false) {
        return { ok: false, status: 403, error: "Servidor oficial não autorizou escrita." };
      }
    }

    const response = await binding.fetch(
      new Request(origin + path, {
        method,
        headers,
        body,
        redirect: "error",
        cache: "no-store",
        signal: AbortSignal.timeout(9000),
      })
    );
    if (response.headers.get("X-Arcana-Control-Environment") !== marker) {
      return { ok: false, status: 503, error: "Resposta de ambiente divergente." };
    }
    return { ok: true, response, marker };
  } catch {
    return { ok: false, status: 503, error: "Servidor de jogo indisponível no momento." };
  }
}
