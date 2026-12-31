import { z } from "zod";
import { getAdmin } from "@/lib/guard";
import { can } from "@/lib/roles";
import { isLocalOrigin, reply } from "@/lib/liveops-proxy";
import { boundedBody } from "@/lib/bounded-body";
import { forwardToWorld, parseWorldEnv } from "@/lib/world-proxy";
import { worldCommandSchema, MODERATOR_ACTIONS, OFFICIAL_MAX, COMMAND_ERROR_MESSAGES } from "@/lib/gm-commands";

export const dynamic = "force-dynamic";

const refSchema = z.string().min(58).max(2048).regex(/^[a-f0-9]+$/).refine(v => v.length % 2 === 0);
const offsetSchema = z.coerce.number().int().min(0).max(1000000);

export async function GET(req: Request) {
  const admin = await getAdmin();
  if (!admin) return reply({ error: "Não autenticado." }, 403);

  const u = new URL(req.url);
  const envParam = u.searchParams.get("environment");
  if (envParam && !["staging", "production", "qa"].includes(envParam)) {
    return reply({ error: "Ambiente inválido." }, 400);
  }
  const environment = parseWorldEnv(envParam);
  const op = u.searchParams.get("op") || "";
  const qs = new URLSearchParams();
  let path = "";

  switch (op) {
    case "capabilities":
      if (!can(admin.role, "players")) return reply({ error: "Sem permissão." }, 403);
      path = "/internal/admin/capabilities";
      break;
    case "gm-catalog":
      if (admin.role !== "owner") return reply({ error: "Somente responsável." }, 403);
      path = "/internal/admin/gm-catalog";
      break;
    case "founders":
      if (admin.role !== "owner") return reply({ error: "Somente responsável." }, 403);
      path = "/internal/admin/founders";
      break;
    case "overview": {
      if (!can(admin.role, "overview")) return reply({ error: "Sem permissão." }, 403);
      const off = offsetSchema.safeParse(u.searchParams.get("offset") ?? "0");
      if (!off.success) return reply({ error: "Offset inválido." }, 400);
      path = (environment === "qa" ? "/internal/admin/overview?offset=" : "/internal/admin/world-overview?offset=") + off.data;
      break;
    }
    case "ops": {
      if (!can(admin.role, "analytics") && !can(admin.role, "ops")) return reply({ error: "Sem permissão." }, 403);
      const cat = u.searchParams.get("category") || "";
      const sev = u.searchParams.get("severity") || "";
      const off = offsetSchema.safeParse(u.searchParams.get("offset") ?? "0");
      if (!off.success) return reply({ error: "Offset inválido." }, 400);
      if (cat) qs.set("category", cat);
      if (sev) qs.set("severity", sev);
      qs.set("offset", String(off.data));
      path = "/internal/admin/ops?" + qs.toString();
      break;
    }
    case "sanctions": {
      if (!can(admin.role, "players")) return reply({ error: "Sem permissão." }, 403);
      const off = offsetSchema.safeParse(u.searchParams.get("offset") ?? "0");
      if (!off.success) return reply({ error: "Offset inválido." }, 400);
      path = "/internal/admin/sanctions?offset=" + off.data;
      break;
    }
    case "accounts-health":
      if (!can(admin.role, "players")) return reply({ error: "Sem permissão." }, 403);
      path = "/internal/admin/accounts/health";
      break;
    case "activity": {
      if (!can(admin.role, "players")) return reply({ error: "Sem permissão." }, 403);
      const off = offsetSchema.safeParse(u.searchParams.get("offset") ?? "0");
      if (!off.success) return reply({ error: "Offset inválido." }, 400);
      qs.set("offset", String(off.data));
      const cat = u.searchParams.get("category") || "";
      const sev = u.searchParams.get("severity") || "";
      const q = (u.searchParams.get("q") || "").slice(0, 80);
      if (cat) qs.set("category", cat);
      if (sev) qs.set("severity", sev);
      if (q) qs.set("q", q);
      path = "/internal/admin/activity?" + qs.toString();
      break;
    }
    case "players": {
      if (!can(admin.role, "players")) return reply({ error: "Sem permissão." }, 403);
      const q = (u.searchParams.get("q") || "").trim().slice(0, 64);
      const status = u.searchParams.get("status") || "all";
      const off = offsetSchema.safeParse(u.searchParams.get("offset") ?? "0");
      if (!off.success || q.includes("@")) return reply({ error: "Filtro inválido." }, 400);
      qs.set("q", q);
      qs.set("status", status);
      qs.set("offset", String(off.data));
      path = "/internal/admin/players?" + qs.toString();
      break;
    }
    case "player": {
      if (!can(admin.role, "players")) return reply({ error: "Sem permissão." }, 403);
      const ref = refSchema.safeParse(u.searchParams.get("ref"));
      if (!ref.success) return reply({ error: "Referência inválida." }, 400);
      path = "/internal/admin/player?ref=" + encodeURIComponent(ref.data);
      break;
    }
    case "player-activity": {
      if (!can(admin.role, "players")) return reply({ error: "Sem permissão." }, 403);
      const ref = refSchema.safeParse(u.searchParams.get("ref"));
      const off = offsetSchema.safeParse(u.searchParams.get("offset") ?? "0");
      if (!ref.success || !off.success) return reply({ error: "Parâmetros inválidos." }, 400);
      qs.set("ref", ref.data);
      qs.set("offset", String(off.data));
      const cat = u.searchParams.get("category") || "";
      if (cat) qs.set("category", cat);
      path = "/internal/admin/player/activity?" + qs.toString();
      break;
    }
    case "audit": {
      if (!can(admin.role, "audit")) return reply({ error: "Sem permissão." }, 403);
      const off = offsetSchema.safeParse(u.searchParams.get("offset") ?? "0");
      if (!off.success) return reply({ error: "Offset inválido." }, 400);
      const action = u.searchParams.get("action") || "";
      qs.set("offset", String(off.data));
      if (action) qs.set("action", action);
      path = "/internal/admin/audit?" + qs.toString();
      break;
    }
    case "reports": {
      if (!can(admin.role, "reports")) return reply({ error: "Sem permissão." }, 403);
      const off = offsetSchema.safeParse(u.searchParams.get("offset") ?? "0");
      if (!off.success) return reply({ error: "Offset inválido." }, 400);
      const status = u.searchParams.get("status") || "";
      qs.set("offset", String(off.data));
      if (status) qs.set("status", status);
      path = "/internal/admin/reports?" + qs.toString();
      break;
    }
    case "catalog": {
      const off = offsetSchema.safeParse(u.searchParams.get("offset") ?? "0");
      if (!off.success) return reply({ error: "Offset inválido." }, 400);
      qs.set("offset", String(off.data));
      const kind = u.searchParams.get("kind") || "";
      const q = (u.searchParams.get("q") || "").slice(0, 80);
      if (kind) qs.set("kind", kind);
      if (q) qs.set("q", q);
      path = "/internal/admin/catalog?" + qs.toString();
      break;
    }
    case "economy": {
      if (!can(admin.role, "economy")) return reply({ error: "Sem permissão." }, 403);
      const after = u.searchParams.get("after") || "";
      if (after) qs.set("after", after);
      path = "/internal/admin/economy" + (qs.toString() ? "?" + qs.toString() : "");
      break;
    }
    default:
      return reply({ error: "Operação inválida." }, 400);
  }

  const forwarded = await forwardToWorld({ environment, path, method: "GET", actor: admin.email, role: admin.role });
  if (!forwarded.ok) return reply({ error: forwarded.error }, forwarded.status);

  const payload = await forwarded.response.json().catch(() => null);
  if (!forwarded.response.ok) {
    const code = typeof payload?.error === "string" ? payload.error : "";
    return reply({ error: COMMAND_ERROR_MESSAGES[code] || "Serviço indisponível neste ambiente." }, forwarded.response.status);
  }
  return reply(payload, forwarded.response.status);
}

export async function POST(req: Request) {
  const admin = await getAdmin();
  if (!admin) return reply({ error: "Não autenticado." }, 403);
  if (!isLocalOrigin(req)) return reply({ error: "Origem não autorizada." }, 403);

  const u = new URL(req.url);
  const envParam = u.searchParams.get("environment");
  if (envParam && !["staging", "production", "qa"].includes(envParam)) {
    return reply({ error: "Ambiente inválido." }, 400);
  }
  const environment = parseWorldEnv(envParam);
  const prod = environment === "production";

  let raw: string;
  try {
    raw = await boundedBody(req, 8192);
  } catch {
    return reply({ error: "Pedido muito grande." }, 413);
  }

  let parsed;
  try {
    parsed = worldCommandSchema.safeParse(JSON.parse(raw));
  } catch {
    return reply({ error: "JSON inválido." }, 400);
  }
  if (!parsed.success) {
    return reply({ error: "Comando inválido: " + (parsed.error.issues[0]?.message || "verifique os campos.") }, 400);
  }

  const cmd = parsed.data;
  const isModAction = MODERATOR_ACTIONS.has(cmd.action);
  if (isModAction) {
    if (!can(admin.role, cmd.action === "announce" ? "announce" : "moderate")) {
      return reply({ error: "Sem permissão para esta ação." }, 403);
    }
  } else if (admin.role !== "owner") {
    return reply({ error: "Somente o responsável pode executar comandos GM." }, 403);
  }

  if (prod && cmd.action !== "announce") {
    if (
      req.headers.get("X-Arcana-Confirm-Environment") !== "production" ||
      req.headers.get("X-Arcana-Confirm-Target") !== cmd.ref
    ) {
      return reply({ error: "Confirme o jogador e o servidor oficial." }, 400);
    }
  }
  if (
    prod &&
    cmd.action === "adjust_runar" &&
    Math.abs(cmd.amount) > OFFICIAL_MAX.adjust_runar
  ) {
    return reply({ error: "Valor acima do limite do servidor oficial." }, 400);
  }

  // The opening of the world has no player: its `ref` is only what the confirmation above compares.
  const sent = cmd.action === "open_founders" ? { requestId: cmd.requestId, reason: cmd.reason, action: cmd.action, epoch: cmd.epoch } : cmd;
  const forwarded = await forwardToWorld({
    environment,
    path: "/internal/admin/command",
    method: "POST",
    actor: admin.email,
    role: admin.role,
    body: JSON.stringify(sent),
  });
  if (!forwarded.ok) return reply({ error: forwarded.error }, forwarded.status);

  const payload = await forwarded.response.json().catch(() => null);
  if (!forwarded.response.ok) {
    const code = typeof payload?.error === "string" ? payload.error : "";
    return reply(
      { error: COMMAND_ERROR_MESSAGES[code] || (forwarded.response.status === 409 ? "Operação recusada ou estado alterado." : "Falha ao aplicar comando.") },
      forwarded.response.status
    );
  }
  return reply(payload, forwarded.response.status);
}
