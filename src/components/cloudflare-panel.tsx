"use client";
import { useState } from "react";
import { Cloud, Cpu, Database, Globe2, RefreshCw, ShieldAlert, ShieldCheck, Activity, Layers, AlertTriangle } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useResource, when } from "./ops-resource";
import type { CloudflareRange, CloudflareSnapshot } from "@/lib/cloudflare-api";

const nf = new Intl.NumberFormat("pt-BR");
const n = (v: number | null | undefined) => (v == null ? "—" : nf.format(v));
const bytes = (b: number | null | undefined) => {
  if (b == null) return "—";
  if (b < 1024) return `${b} B`;
  if (b < 1048576) return `${(b / 1024).toFixed(1)} KB`;
  if (b < 1073741824) return `${(b / 1048576).toFixed(2)} MB`;
  return `${(b / 1073741824).toFixed(2)} GB`;
};

export function CloudflarePanel({ revision = 0 }: { revision?: number }) {
  const [range, setRange] = useState<CloudflareRange>("24h");
  const [bust, setBust] = useState(0);
  const res = useResource<CloudflareSnapshot>(
    `/api/admin/cloudflare?range=${range}${bust ? "&refresh=1" : ""}`,
    revision + bust
  );
  const data = res?.data;

  if (!data) {
    return (
      <Card className="panel">
        <div className="panel-head">
          <div>
            <h2>Cloudflare API · Edge, Workers & Durable Objects</h2>
            <p>{res?.error || "Consultando telemetria oficial da Cloudflare…"}</p>
          </div>
          <Cloud size={20} className="muted" />
        </div>
      </Card>
    );
  }

  if (!data.configured) {
    return (
      <Card className="panel">
        <div className="panel-head">
          <div>
            <h2>Cloudflare API · Integração pronta para ativar</h2>
            <p>Conecte seu token da Cloudflare para ver requisições, erros, CPU real, Durable Objects, deployments e WAF em tempo real.</p>
          </div>
          <Badge variant="outline" className="lc-status warning">Pendente de configuração</Badge>
        </div>
        <div className="cf-setup-grid">
          <div className="cf-setup-box">
            <strong>1. Variáveis de ambiente / secrets necessárias</strong>
            <ul>
              <li><code>CLOUDFLARE_API_TOKEN</code> — Token de API com leitura (obrigatório)</li>
              <li><code>CLOUDFLARE_ACCOUNT_ID</code> — ID da sua conta Cloudflare (obrigatório)</li>
              <li><code>CLOUDFLARE_ZONE_ID</code> — ID da zona do domínio (opcional: ativa tráfego HTTP e eventos WAF/Firewall)</li>
              <li><code>CLOUDFLARE_WORKERS</code> — Lista de workers monitorados (padrão: <code>{data.watchedWorkers.join(", ")}</code>)</li>
            </ul>
          </div>
          <div className="cf-setup-box">
            <strong>2. Permissões recomendadas no Token Cloudflare</strong>
            <ul>
              <li><code>Account → Account Analytics → Read</code> (Workers & Durable Objects GraphQL)</li>
              <li><code>Account → Workers Scripts → Read</code> (Inventário e deploys ativos)</li>
              <li><code>Zone → Analytics → Read</code> (Opcional: tráfego HTTP, cache e status 2xx/4xx/5xx)</li>
              <li><code>Zone → Firewall Services → Read</code> (Opcional: bloqueios WAF e rate limits)</li>
            </ul>
            <p className="lc-muted" style={{ marginTop: 8 }}>
              Faltando agora: <b>{data.missingEnv.join(", ")}</b>. Em produção no Worker, configure via <code>wrangler secret put</code> ou painel Cloudflare.
            </p>
          </div>
        </div>
      </Card>
    );
  }

  const maxReq = Math.max(1, ...data.workers.series.map(p => p.requests));

  return (
    <div className="lc-stack">
      <Card className="panel">
        <div className="panel-head">
          <div>
            <h2>Cloudflare API · Visão da Infraestrutura Real</h2>
            <p>
              Conta <code>{data.accountIdMasked}</code> · Atualizado às {when(data.observedAt)}
              {data.hasZone ? " · Zona/WAF ativa" : " · Sem CLOUDFLARE_ZONE_ID (opcional)"}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {(["6h", "24h", "7d"] as CloudflareRange[]).map(r => (
              <Button key={r} size="sm" variant={range === r ? "default" : "outline"} onClick={() => setRange(r)}>
                {r}
              </Button>
            ))}
            <Button size="icon" variant="outline" aria-label="Atualizar Cloudflare" onClick={() => setBust(v => v + 1)}>
              <RefreshCw size={15} />
            </Button>
          </div>
        </div>

        {(data.workers.error || data.deployments.error || data.zone.error) && (
          <div className="preview-notice" role="alert">
            <AlertTriangle size={16} />
            <span>
              Aviso parcial da API Cloudflare: {[data.workers.error, data.deployments.error, data.zone.error].filter(Boolean).join(" · ")}
            </span>
          </div>
        )}

        <div className="metrics-grid">
          <Card className="metric-card">
            <div className="metric-head"><span>Requisições Workers ({range})</span><span className="metric-icon"><Cloud size={17} /></span></div>
            <div className="metric-value">{n(data.workers.totals.requests)}</div>
            <div className="metric-caption">{n(data.workers.totals.subrequests)} sub-requisições</div>
          </Card>
          <Card className="metric-card">
            <div className="metric-head"><span>Erros Workers</span><span className="metric-icon"><ShieldAlert size={17} /></span></div>
            <div className="metric-value">{n(data.workers.totals.errors)}<span>{data.workers.totals.errorRate}%</span></div>
            <div className="metric-caption">{data.workers.totals.errors === 0 ? "Nenhum erro registrado" : "Taxa sobre total de invocações"}</div>
          </Card>
          <Card className="metric-card">
            <div className="metric-head"><span>CPU Workers (p95 máx)</span><span className="metric-icon"><Cpu size={17} /></span></div>
            <div className="metric-value">{data.workers.totals.cpuP95MaxMs ?? "—"}<span>ms</span></div>
            <div className="metric-caption">Tempo real de CPU medido na borda Cloudflare</div>
          </Card>
          <Card className="metric-card">
            <div className="metric-head"><span>Durable Objects ({range})</span><span className="metric-icon"><Database size={17} /></span></div>
            <div className="metric-value">{n(data.durableObjects.metrics.requests)}</div>
            <div className="metric-caption">
              {n(data.durableObjects.metrics.errors)} erros · Storage {bytes(data.durableObjects.metrics.storedBytes)}
            </div>
          </Card>
        </div>

        {data.workers.series.length > 0 && (
          <div className="cf-series-wrap">
            <div className="panel-head" style={{ marginBottom: 10 }}>
              <div>
                <h3 style={{ margin: 0, fontSize: 13, fontWeight: 600 }}>Volume horário de requisições e erros (Workers)</h3>
                <p>Cada barra representa uma hora agregada via GraphQL Analytics</p>
              </div>
              <Badge variant="outline">{data.workers.series.length} pontos</Badge>
            </div>
            <div className="cf-bars" role="img" aria-label="Série temporal de requisições Workers">
              {data.workers.series.map((p, i) => (
                <div
                  key={p.time + i}
                  className={p.errors > 0 ? "cf-bar has-error" : "cf-bar"}
                  title={`${when(p.time)} · ${n(p.requests)} req · ${n(p.errors)} erros · CPU p95: ${p.cpuP95Ms ?? "—"} ms`}
                >
                  <i style={{ height: `${Math.max(4, Math.round((p.requests / maxReq) * 100))}%` }} />
                </div>
              ))}
            </div>
          </div>
        )}
      </Card>

      <div className="studio-two">
        <Card className="panel">
          <div className="panel-head">
            <div>
              <h2>Workers por Serviço</h2>
              <p>Desempenho individual de cada Worker da conta ({range})</p>
            </div>
            <Activity size={17} className="muted" />
          </div>
          {data.workers.byScript.length > 0 ? (
            <div className="table-scroll">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Worker</TableHead>
                    <TableHead className="text-right">Req</TableHead>
                    <TableHead className="text-right">Erros</TableHead>
                    <TableHead className="text-right">CPU p50 / p95 / p99</TableHead>
                    <TableHead className="text-right">Duração p95</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.workers.byScript.map(w => (
                    <TableRow key={w.scriptName}>
                      <TableCell>
                        <b>{w.scriptName}</b>
                        {data.watchedWorkers.includes(w.scriptName) && <small className="cell-sub">Projeto Arcana</small>}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{n(w.requests)}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        <Badge variant="outline" className={w.errors > 0 ? "lc-status critical" : "status-online"}>
                          {n(w.errors)} ({w.errorRate}%)
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {w.cpuP50Ms ?? "—"} / {w.cpuP95Ms ?? "—"} / {w.cpuP99Ms ?? "—"} ms
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{w.durationP95Ms ?? "—"} ms</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <div className="empty-state">Nenhuma invocação registrada neste período.</div>
          )}
        </Card>

        <Card className="panel">
          <div className="panel-head">
            <div>
              <h2>Durable Objects & Deployments</h2>
              <p>Armazenamento SQLite/DO e scripts ativos na Cloudflare</p>
            </div>
            <Layers size={17} className="muted" />
          </div>
          <div className="ops-metrics">
            <div><small>DO Requests</small><b>{n(data.durableObjects.metrics.requests)}</b></div>
            <div><small>DO Erros</small><b>{n(data.durableObjects.metrics.errors)}</b></div>
            <div><small>DO CPU p95</small><b>{data.durableObjects.metrics.cpuP95Ms != null ? `${data.durableObjects.metrics.cpuP95Ms} ms` : "—"}</b></div>
            <div><small>Storage</small><b>{bytes(data.durableObjects.metrics.storedBytes)}</b></div>
            <div><small>Leituras</small><b>{n(data.durableObjects.metrics.storageReads)}</b></div>
            <div><small>Escritas</small><b>{n(data.durableObjects.metrics.storageWrites)}</b></div>
          </div>
          {data.deployments.scripts.length > 0 ? (
            <div className="table-scroll">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Script</TableHead>
                    <TableHead>Compatibilidade</TableHead>
                    <TableHead>Último deploy</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.deployments.scripts.slice(0, 12).map(s => (
                    <TableRow key={s.id}>
                      <TableCell><b>{s.id}</b></TableCell>
                      <TableCell>{s.compatibilityDate || "—"}</TableCell>
                      <TableCell>{s.modifiedOn ? when(s.modifiedOn) : "—"}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <p className="lc-muted">Nenhum script retornado pela API REST.</p>
          )}
        </Card>
      </div>

      {data.zone.status === "live" && data.zone.traffic && (
        <div className="studio-two">
          <Card className="panel">
            <div className="panel-head">
              <div>
                <h2>Tráfego HTTP da Zona ({range})</h2>
                <p>Edge requests, cache e distribuição de status</p>
              </div>
              <Globe2 size={17} className="muted" />
            </div>
            <div className="ops-metrics">
              <div><small>Total HTTP</small><b>{n(data.zone.traffic.requests)}</b></div>
              <div><small>Cache Hit</small><b>{data.zone.traffic.cacheHitRatio}%</b></div>
              <div><small>2xx OK</small><b>{n(data.zone.traffic.status2xx)}</b></div>
              <div><small>4xx Cliente</small><b>{n(data.zone.traffic.status4xx)}</b></div>
              <div><small>5xx Servidor</small><b>{n(data.zone.traffic.status5xx)}</b></div>
              <div><small>Ameaças</small><b>{n(data.zone.traffic.threats)}</b></div>
              <div><small>Tráfego</small><b>{bytes(data.zone.traffic.bytes)}</b></div>
            </div>
          </Card>

          <Card className="panel">
            <div className="panel-head">
              <div>
                <h2>Eventos WAF & Firewall</h2>
                <p>Bloqueios, desafios e rate limits recentes na borda</p>
              </div>
              <ShieldCheck size={17} className="muted" />
            </div>
            {data.zone.firewall.length > 0 ? (
              <div className="table-scroll">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Hora</TableHead>
                      <TableHead>Ação</TableHead>
                      <TableHead>País</TableHead>
                      <TableHead>Rota</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.zone.firewall.slice(0, 20).map((f, i) => (
                      <TableRow key={f.time + i}>
                        <TableCell>{when(f.time)}</TableCell>
                        <TableCell><Badge variant="outline" className="lc-status warning">{f.action}</Badge></TableCell>
                        <TableCell>{f.country}</TableCell>
                        <TableCell><code>{f.method} {f.path}</code></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            ) : (
              <div className="empty-state">Nenhum evento de firewall/WAF neste período.</div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
