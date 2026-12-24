import "server-only";
import { setting } from "@/lib/runtime";

export type CloudflareRange = "6h" | "24h" | "7d";

export type WorkerMetrics = {
  scriptName: string;
  requests: number;
  subrequests: number;
  errors: number;
  errorRate: number;
  cpuP50Ms: number | null;
  cpuP95Ms: number | null;
  cpuP99Ms: number | null;
  durationP95Ms: number | null;
};

export type WorkerSeriesPoint = {
  time: string;
  requests: number;
  errors: number;
  cpuP95Ms: number | null;
};

export type DurableObjectMetrics = {
  requests: number;
  errors: number;
  subrequests: number;
  cpuP95Ms: number | null;
  storedBytes: number | null;
  storageReads: number | null;
  storageWrites: number | null;
};

export type DeployedWorker = {
  id: string;
  modifiedOn: string | null;
  createdOn: string | null;
  compatibilityDate: string | null;
  usageModel: string | null;
  etag: string | null;
};

export type ZoneTrafficMetrics = {
  requests: number;
  cachedRequests: number;
  cacheHitRatio: number;
  threats: number;
  bytes: number;
  status2xx: number;
  status4xx: number;
  status5xx: number;
  series: { time: string; requests: number; threats: number; cached: number }[];
};

export type FirewallEvent = {
  time: string;
  action: string;
  source: string;
  country: string;
  method: string;
  path: string;
  ruleId: string | null;
};

export type CloudflareSnapshot = {
  configured: boolean;
  hasZone: boolean;
  range: CloudflareRange;
  observedAt: string;
  accountIdMasked: string | null;
  watchedWorkers: string[];
  workers: {
    status: "live" | "error" | "unavailable";
    error?: string;
    totals: {
      requests: number;
      subrequests: number;
      errors: number;
      errorRate: number;
      cpuP95MaxMs: number | null;
    };
    byScript: WorkerMetrics[];
    series: WorkerSeriesPoint[];
  };
  durableObjects: {
    status: "live" | "error" | "unavailable";
    error?: string;
    metrics: DurableObjectMetrics;
  };
  deployments: {
    status: "live" | "error" | "unavailable";
    error?: string;
    scripts: DeployedWorker[];
  };
  zone: {
    status: "live" | "unconfigured" | "error";
    error?: string;
    traffic: ZoneTrafficMetrics | null;
    firewall: FirewallEvent[];
  };
  missingEnv: string[];
};

type FetchFn = typeof fetch;
type CacheEntry = { at: number; data: CloudflareSnapshot };
const cache = new Map<string, CacheEntry>();
const CACHE_TTL_MS = 30000;
const CF_API = "https://api.cloudflare.com/client/v4";
const DEFAULT_WORKERS = [
  "project-arcana-test",
  "project-arcana-online",
  "project-arcana-admin-qa",
  "arcana-admin",
];

function maskId(id: string | undefined): string | null {
  if (!id || id.length < 8) return null;
  return id.slice(0, 4) + "…" + id.slice(-4);
}

function windowBounds(range: CloudflareRange, now = new Date()) {
  const hours = range === "6h" ? 6 : range === "7d" ? 168 : 24;
  const end = now.toISOString();
  const start = new Date(now.getTime() - hours * 3600000).toISOString();
  return { start, end, hours };
}

function num(v: unknown): number {
  return typeof v === "number" && Number.isFinite(v) ? v : 0;
}

function usToMs(v: unknown): number | null {
  if (typeof v !== "number" || !Number.isFinite(v)) return null;
  return Math.round((v / 1000) * 100) / 100;
}

async function cfGraphQL(
  token: string,
  query: string,
  variables: Record<string, unknown>,
  fetchImpl: FetchFn
): Promise<{ data?: Record<string, unknown>; error?: string }> {
  const res = await fetchImpl(CF_API + "/graphql", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({ query, variables }),
    cache: "no-store",
    signal: AbortSignal.timeout(9000),
  });
  if (!res.ok) {
    return { error: `Cloudflare GraphQL HTTP ${res.status}` };
  }
  const payload = (await res.json()) as {
    data?: Record<string, unknown>;
    errors?: { message?: string }[];
  };
  if (payload.errors?.length && !payload.data) {
    return { error: payload.errors[0]?.message || "Erro na consulta GraphQL da Cloudflare" };
  }
  return {
    data: payload.data,
    error: payload.errors?.length ? payload.errors[0]?.message : undefined,
  };
}

async function cfRest<T>(
  token: string,
  path: string,
  fetchImpl: FetchFn
): Promise<{ result?: T; error?: string }> {
  const res = await fetchImpl(CF_API + path, {
    method: "GET",
    headers: {
      Authorization: "Bearer " + token,
      Accept: "application/json",
    },
    cache: "no-store",
    signal: AbortSignal.timeout(9000),
  });
  if (!res.ok) {
    return { error: `Cloudflare REST HTTP ${res.status}` };
  }
  const payload = (await res.json()) as {
    success?: boolean;
    result?: T;
    errors?: { message?: string }[];
  };
  if (!payload.success) {
    return { error: payload.errors?.[0]?.message || "Falha na API REST da Cloudflare" };
  }
  return { result: payload.result };
}

const ACCOUNT_GQL = `
query ArcanaAccountAnalytics($accountTag: String!, $since: Time!, $until: Time!) {
  viewer {
    accounts(filter: { accountTag: $accountTag }) {
      workersByScript: workersInvocationsAdaptive(
        limit: 50
        filter: { datetime_geq: $since, datetime_leq: $until }
      ) {
        dimensions { scriptName }
        sum { requests subrequests errors }
        quantiles { cpuTimeP50 cpuTimeP95 cpuTimeP99 durationP95 }
      }
      workersSeries: workersInvocationsAdaptive(
        limit: 200
        filter: { datetime_geq: $since, datetime_leq: $until }
        orderBy: [datetimeHour_ASC]
      ) {
        dimensions { datetimeHour }
        sum { requests errors }
        quantiles { cpuTimeP95 }
      }
      doInvocations: durableObjectsInvocationsAdaptiveGroups(
        limit: 50
        filter: { datetime_geq: $since, datetime_leq: $until }
      ) {
        sum { requests errors subrequests }
        quantiles { cpuTimeP95 }
      }
      doStorage: durableObjectsStorageGroups(
        limit: 50
        filter: { datetime_geq: $since, datetime_leq: $until }
      ) {
        max { storedBytes }
        sum { readUnits writeUnits }
      }
    }
  }
}`;

const ZONE_GQL = `
query ArcanaZoneAnalytics($zoneTag: String!, $since: Time!, $until: Time!) {
  viewer {
    zones(filter: { zoneTag: $zoneTag }) {
      traffic: httpRequests1hGroups(
        limit: 168
        filter: { datetime_geq: $since, datetime_leq: $until }
        orderBy: [datetime_ASC]
      ) {
        dimensions { datetime }
        sum {
          requests
          cachedRequests
          threats
          bytes
          responseStatusMap { edgeResponseStatus requests }
        }
      }
      firewall: firewallEventsAdaptive(
        limit: 40
        filter: { datetime_geq: $since, datetime_leq: $until }
        orderBy: [datetime_DESC]
      ) {
        datetime
        action
        source
        clientCountryName
        clientRequestHTTPMethodName
        clientRequestPath
        ruleId
      }
    }
  }
}`;

export type CloudflareConfig = {
  token?: string;
  accountId?: string;
  zoneId?: string;
  workers?: string[];
};

export function readCloudflareConfig(): CloudflareConfig {
  const token = setting("CLOUDFLARE_API_TOKEN")?.trim();
  const accountId = setting("CLOUDFLARE_ACCOUNT_ID")?.trim();
  const zoneId = setting("CLOUDFLARE_ZONE_ID")?.trim();
  const rawWorkers = setting("CLOUDFLARE_WORKERS")?.trim();
  const workers = rawWorkers
    ? rawWorkers.split(",").map(s => s.trim()).filter(Boolean).slice(0, 20)
    : DEFAULT_WORKERS;
  return { token, accountId, zoneId, workers };
}

export async function fetchCloudflareSnapshot(
  range: CloudflareRange = "24h",
  opts: { config?: CloudflareConfig; fetchImpl?: FetchFn; bypassCache?: boolean } = {}
): Promise<CloudflareSnapshot> {
  const cfg = opts.config ?? readCloudflareConfig();
  const fetchImpl = opts.fetchImpl ?? fetch;
  const observedAt = new Date().toISOString();
  const missingEnv: string[] = [];
  if (!cfg.token) missingEnv.push("CLOUDFLARE_API_TOKEN");
  if (!cfg.accountId) missingEnv.push("CLOUDFLARE_ACCOUNT_ID");
  const watchedWorkers = cfg.workers?.length ? cfg.workers : DEFAULT_WORKERS;

  if (missingEnv.length > 0) {
    return {
      configured: false,
      hasZone: Boolean(cfg.zoneId),
      range,
      observedAt,
      accountIdMasked: maskId(cfg.accountId),
      watchedWorkers,
      workers: {
        status: "unavailable",
        totals: { requests: 0, subrequests: 0, errors: 0, errorRate: 0, cpuP95MaxMs: null },
        byScript: [],
        series: [],
      },
      durableObjects: {
        status: "unavailable",
        metrics: { requests: 0, errors: 0, subrequests: 0, cpuP95Ms: null, storedBytes: null, storageReads: null, storageWrites: null },
      },
      deployments: { status: "unavailable", scripts: [] },
      zone: { status: "unconfigured", traffic: null, firewall: [] },
      missingEnv,
    };
  }

  const cacheKey = `${cfg.accountId}:${cfg.zoneId || ""}:${range}`;
  const cached = !opts.bypassCache ? cache.get(cacheKey) : undefined;
  if (cached && Date.now() - cached.at < CACHE_TTL_MS) {
    return cached.data;
  }

  const { start, end } = windowBounds(range);
  const token = cfg.token!;
  const accountId = cfg.accountId!;
  const zoneId = cfg.zoneId;

  type RawScript = {
    id: string;
    modified_on?: string;
    created_on?: string;
    compatibility_date?: string;
    usage_model?: string;
    etag?: string;
  };
  const [acctRes, scriptsRes, zoneRes] = await Promise.all([
    cfGraphQL(token, ACCOUNT_GQL, { accountTag: accountId, since: start, until: end }, fetchImpl).catch(
      (e): { data?: Record<string, unknown>; error?: string } => ({
        error: e instanceof Error ? e.message : "Falha ao consultar Workers/DO Analytics",
      })
    ),
    cfRest<RawScript[]>(token, `/accounts/${encodeURIComponent(accountId)}/workers/scripts`, fetchImpl).catch(
      (e): { result?: RawScript[]; error?: string } => ({
        error: e instanceof Error ? e.message : "Falha ao listar Workers",
      })
    ),
    zoneId
      ? cfGraphQL(token, ZONE_GQL, { zoneTag: zoneId, since: start, until: end }, fetchImpl).catch(
          (e): { data?: Record<string, unknown>; error?: string } => ({
            error: e instanceof Error ? e.message : "Falha ao consultar Zone Analytics",
          })
        )
      : Promise.resolve(null),
  ]);

  // Parse Workers & Durable Objects GraphQL
  const accountNode = (
    (acctRes?.data as { viewer?: { accounts?: Record<string, unknown>[] } } | undefined)?.viewer?.accounts?.[0] ?? null
  ) as Record<string, unknown> | null;

  const workersByScriptRaw = Array.isArray(accountNode?.workersByScript)
    ? (accountNode.workersByScript as {
        dimensions?: { scriptName?: string };
        sum?: { requests?: number; subrequests?: number; errors?: number };
        quantiles?: { cpuTimeP50?: number; cpuTimeP95?: number; cpuTimeP99?: number; durationP95?: number };
      }[])
    : [];

  const byScript: WorkerMetrics[] = workersByScriptRaw
    .map(row => {
      const requests = num(row.sum?.requests);
      const errors = num(row.sum?.errors);
      return {
        scriptName: row.dimensions?.scriptName || "desconhecido",
        requests,
        subrequests: num(row.sum?.subrequests),
        errors,
        errorRate: requests > 0 ? Math.round((errors / requests) * 10000) / 100 : 0,
        cpuP50Ms: usToMs(row.quantiles?.cpuTimeP50),
        cpuP95Ms: usToMs(row.quantiles?.cpuTimeP95),
        cpuP99Ms: usToMs(row.quantiles?.cpuTimeP99),
        durationP95Ms: usToMs(row.quantiles?.durationP95),
      };
    })
    .sort((a, b) => b.requests - a.requests);

  const workersSeriesRaw = Array.isArray(accountNode?.workersSeries)
    ? (accountNode.workersSeries as {
        dimensions?: { datetimeHour?: string };
        sum?: { requests?: number; errors?: number };
        quantiles?: { cpuTimeP95?: number };
      }[])
    : [];

  const series: WorkerSeriesPoint[] = workersSeriesRaw.map(row => ({
    time: row.dimensions?.datetimeHour || "",
    requests: num(row.sum?.requests),
    errors: num(row.sum?.errors),
    cpuP95Ms: usToMs(row.quantiles?.cpuTimeP95),
  }));

  const totalReq = byScript.reduce((s, w) => s + w.requests, 0);
  const totalSub = byScript.reduce((s, w) => s + w.subrequests, 0);
  const totalErr = byScript.reduce((s, w) => s + w.errors, 0);
  const cpuValues = byScript.map(w => w.cpuP95Ms).filter((v): v is number => v !== null);

  const doInvRaw = Array.isArray(accountNode?.doInvocations)
    ? (accountNode.doInvocations as { sum?: { requests?: number; errors?: number; subrequests?: number }; quantiles?: { cpuTimeP95?: number } }[])
    : [];
  const doStorRaw = Array.isArray(accountNode?.doStorage)
    ? (accountNode.doStorage as { max?: { storedBytes?: number }; sum?: { readUnits?: number; writeUnits?: number } }[])
    : [];

  const doMetrics: DurableObjectMetrics = {
    requests: doInvRaw.reduce((s, r) => s + num(r.sum?.requests), 0),
    errors: doInvRaw.reduce((s, r) => s + num(r.sum?.errors), 0),
    subrequests: doInvRaw.reduce((s, r) => s + num(r.sum?.subrequests), 0),
    cpuP95Ms: doInvRaw.length ? usToMs(Math.max(...doInvRaw.map(r => num(r.quantiles?.cpuTimeP95)))) : null,
    storedBytes: doStorRaw.length ? Math.max(...doStorRaw.map(r => num(r.max?.storedBytes))) : null,
    storageReads: doStorRaw.length ? doStorRaw.reduce((s, r) => s + num(r.sum?.readUnits), 0) : null,
    storageWrites: doStorRaw.length ? doStorRaw.reduce((s, r) => s + num(r.sum?.writeUnits), 0) : null,
  };

  // Parse deployed scripts
  const scriptsList: DeployedWorker[] = Array.isArray(scriptsRes?.result)
    ? scriptsRes.result
        .map(s => ({
          id: s.id,
          modifiedOn: s.modified_on || null,
          createdOn: s.created_on || null,
          compatibilityDate: s.compatibility_date || null,
          usageModel: s.usage_model || null,
          etag: s.etag || null,
        }))
        .sort((a, b) => {
          const aWatch = watchedWorkers.includes(a.id) ? 0 : 1;
          const bWatch = watchedWorkers.includes(b.id) ? 0 : 1;
          return aWatch - bWatch || (b.modifiedOn || "").localeCompare(a.modifiedOn || "");
        })
    : [];

  // Parse Zone Traffic & Firewall
  let zoneSection: CloudflareSnapshot["zone"] = { status: "unconfigured", traffic: null, firewall: [] };
  if (zoneId && zoneRes) {
    const zoneNode = (
      (zoneRes.data as { viewer?: { zones?: Record<string, unknown>[] } } | undefined)?.viewer?.zones?.[0] ?? null
    ) as Record<string, unknown> | null;
    if (!zoneNode && zoneRes.error) {
      zoneSection = { status: "error", error: zoneRes.error, traffic: null, firewall: [] };
    } else {
      const trafficRaw = Array.isArray(zoneNode?.traffic)
        ? (zoneNode.traffic as {
            dimensions?: { datetime?: string };
            sum?: {
              requests?: number;
              cachedRequests?: number;
              threats?: number;
              bytes?: number;
              responseStatusMap?: { edgeResponseStatus?: number; requests?: number }[];
            };
          }[])
        : [];
      let requests = 0, cachedRequests = 0, threats = 0, bytes = 0, status2xx = 0, status4xx = 0, status5xx = 0;
      const zSeries = trafficRaw.map(row => {
        const r = num(row.sum?.requests);
        const c = num(row.sum?.cachedRequests);
        const t = num(row.sum?.threats);
        requests += r;
        cachedRequests += c;
        threats += t;
        bytes += num(row.sum?.bytes);
        for (const st of row.sum?.responseStatusMap || []) {
          const code = num(st.edgeResponseStatus);
          const cnt = num(st.requests);
          if (code >= 200 && code < 300) status2xx += cnt;
          else if (code >= 400 && code < 500) status4xx += cnt;
          else if (code >= 500) status5xx += cnt;
        }
        return { time: row.dimensions?.datetime || "", requests: r, threats: t, cached: c };
      });
      const fwRaw = Array.isArray(zoneNode?.firewall)
        ? (zoneNode.firewall as {
            datetime?: string;
            action?: string;
            source?: string;
            clientCountryName?: string;
            clientRequestHTTPMethodName?: string;
            clientRequestPath?: string;
            ruleId?: string;
          }[])
        : [];
      const firewall: FirewallEvent[] = fwRaw.map(e => ({
        time: e.datetime || "",
        action: e.action || "unknown",
        source: e.source || "unknown",
        country: e.clientCountryName || "—",
        method: e.clientRequestHTTPMethodName || "GET",
        path: (e.clientRequestPath || "/").slice(0, 120),
        ruleId: e.ruleId || null,
      }));
      zoneSection = {
        status: "live",
        error: zoneRes.error,
        traffic: {
          requests,
          cachedRequests,
          cacheHitRatio: requests > 0 ? Math.round((cachedRequests / requests) * 10000) / 100 : 0,
          threats,
          bytes,
          status2xx,
          status4xx,
          status5xx,
          series: zSeries,
        },
        firewall,
      };
    }
  }

  const snapshot: CloudflareSnapshot = {
    configured: true,
    hasZone: Boolean(zoneId),
    range,
    observedAt,
    accountIdMasked: maskId(accountId),
    watchedWorkers,
    workers: {
      status: accountNode ? "live" : "error",
      error: acctRes?.error,
      totals: {
        requests: totalReq,
        subrequests: totalSub,
        errors: totalErr,
        errorRate: totalReq > 0 ? Math.round((totalErr / totalReq) * 10000) / 100 : 0,
        cpuP95MaxMs: cpuValues.length ? Math.max(...cpuValues) : null,
      },
      byScript,
      series,
    },
    durableObjects: {
      status: accountNode ? "live" : "error",
      error: acctRes?.error,
      metrics: doMetrics,
    },
    deployments: {
      status: Array.isArray(scriptsRes?.result) ? "live" : "error",
      error: scriptsRes?.error,
      scripts: scriptsList,
    },
    zone: zoneSection,
    missingEnv: [],
  };

  cache.set(cacheKey, { at: Date.now(), data: snapshot });
  return snapshot;
}
