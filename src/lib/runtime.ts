// Native Next.js runtime. The Cloudflare vinext build substitutes runtime.cloudflare.ts.
export const isCloudflare = false as boolean;
export type GameBinding = { fetch(request: Request): Promise<Response> };

export function setting(key: string): string | undefined {
  return process.env[key];
}

function vpsBinding(): GameBinding | undefined {
  const raw = process.env.ARCANA_VPS_GAME_URL;
  if (!raw) return undefined;
  let base: URL;
  try {
    base = new URL(raw);
  } catch {
    return undefined;
  }
  if (!["http:", "https:"].includes(base.protocol)) return undefined;
  return {
    async fetch(request: Request): Promise<Response> {
      const incoming = new URL(request.url);
      const target = new URL(incoming.pathname + incoming.search, base);
      const headers = new Headers(request.headers);
      headers.delete("host");
      const init: RequestInit = {
        method: request.method,
        headers,
        redirect: "error",
        cache: "no-store",
        signal: request.signal,
      };
      if (!["GET", "HEAD"].includes(request.method)) {
        init.body = await request.arrayBuffer();
      }
      return fetch(target, init);
    },
  };
}

export function gameBinding(): GameBinding | undefined {
  return vpsBinding();
}
export function directoryBinding(_environment: string): GameBinding | undefined {
  return vpsBinding();
}
export function presenceBinding(_environment: "staging" | "production"): GameBinding | undefined {
  return vpsBinding();
}
export function controlBinding(_environment: "staging" | "production"): GameBinding | undefined {
  return vpsBinding();
}
export function betaBinding(): GameBinding | undefined {
  return undefined;
}
export function sessionNamespace(): unknown {
  return undefined;
}
