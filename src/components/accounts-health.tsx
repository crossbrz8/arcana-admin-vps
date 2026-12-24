"use client";
import { useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, Database, KeyRound, RefreshCw, RotateCcw, Search, ShieldAlert, UserX, Wrench } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useResource, when } from "./ops-resource";
import type { WorldEnv } from "@/lib/world-proxy";
import type { Role } from "@/lib/roles";

type AccountHealthItem = {
  ref: string;
  accountKey: string;
  name: string;
  authType: "email" | "google" | "other";
  saveState: "ready" | "no_character" | "corrupted";
  severity: "critical" | "warning" | "ok";
  version: number;
  status: string;
  activeSessions: number;
  suspended: boolean;
  permanentBan: boolean;
  mutedUntil: string | null;
  checkpoints: string[];
  problems: string[];
};

type AccountIncident = {
  id: number;
  time: string;
  accountKey: string | null;
  category: string;
  code: string;
  severity: string;
  summary: string;
  details: Record<string, unknown>;
};

type AccountsHealthData = {
  asOf: string;
  summary: {
    totalAccounts: number;
    healthy: number;
    corruptedSaves: number;
    noCharacter: number;
    walletIssues: number;
    equipmentIssues: number;
    suspended: number;
    withCheckpoints: number;
    activeSessions: number;
  };
  accounts: AccountHealthItem[];
  recentIncidents: AccountIncident[];
};

const checkpointLabels: Record<string, string> = {
  legacy_saves: "Save legado (v1)",
  pre_runar: "Antes da migração RUNAR",
  pre_weapon_skills_v1: "Antes da revisão de skills",
  admin_recovery_snapshots: "Snapshot pré-recuperação",
};

export function AccountsHealth({
  environment,
  role,
  revision = 0,
  onOpenPlayer,
}: {
  environment: WorldEnv;
  role: Role | null;
  revision?: number;
  onOpenPlayer?: (ref: string, accountKey: string, name: string) => void;
}) {
  const [tab, setTab] = useState<"problems" | "incidents">("problems");
  const [filter, setFilter] = useState<"all" | "critical" | "no_character" | "checkpoints">("all");
  const [query, setQuery] = useState("");
  const [localRev, setLocalRev] = useState(0);
  const [busy, setBusy] = useState<string | null>(null);
  const [feedback, setFeedback] = useState("");

  const res = useResource<AccountsHealthData>(
    `/api/admin/world?environment=${environment}&op=accounts-health`,
    revision + localRev
  );
  const data = res?.data;
  const isOwner = role === "owner";

  const filteredAccounts = useMemo(() => {
    if (!data) return [];
    const q = query.trim().toLowerCase();
    return data.accounts.filter(a => {
      if (filter === "critical" && a.severity !== "critical") return false;
      if (filter === "no_character" && a.saveState !== "no_character") return false;
      if (filter === "checkpoints" && a.checkpoints.length === 0) return false;
      if (!q) return true;
      return [a.name, a.accountKey, ...a.problems, ...a.checkpoints].join(" ").toLowerCase().includes(q);
    });
  }, [data, filter, query]);

  const filteredIncidents = useMemo(() => {
    if (!data) return [];
    const q = query.trim().toLowerCase();
    if (!q) return data.recentIncidents;
    return data.recentIncidents.filter(i =>
      [i.accountKey || "", i.code, i.summary, JSON.stringify(i.details)].join(" ").toLowerCase().includes(q)
    );
  }, [data, query]);

  async function runRecovery(
    item: AccountHealthItem,
    payload: Record<string, unknown>,
    defaultReason: string
  ) {
    if (busy) return;
    if (environment === "production") {
      const check = window.prompt(`CONFIRMAÇÃO OFICIAL: Digite OFICIAL ${item.accountKey} para prosseguir:`);
      if (check !== `OFICIAL ${item.accountKey}`) return;
    }
    const reason = window.prompt("Motivo da operação de recuperação (mín. 6 caracteres):", defaultReason);
    if (!reason || reason.trim().length < 6) return;

    setBusy(item.accountKey);
    setFeedback("");
    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (environment === "production") {
        headers["X-Arcana-Confirm-Environment"] = "production";
        headers["X-Arcana-Confirm-Target"] = item.ref;
      }
      const r = await fetch(`/api/admin/world?environment=${environment}`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          requestId: crypto.randomUUID(),
          ref: item.ref,
          reason: reason.trim(),
          ...payload,
        }),
      });
      const out = await r.json();
      if (!r.ok) throw new Error(out.error || "Falha na recuperação.");
      setFeedback(`Operação aplicada com sucesso para ${item.name} (${item.accountKey}).`);
      setLocalRev(v => v + 1);
    } catch (e) {
      setFeedback(e instanceof Error ? e.message : "Erro ao recuperar conta.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="lc-stack">
      <div className="metrics-grid">
        <Card className="metric-card">
          <div className="metric-head"><span>Contas saudáveis</span><span className="metric-icon"><CheckCircle2 size={17} /></span></div>
          <div className="metric-value">{data ? data.summary.healthy : "—"}<span>/ {data?.summary.totalAccounts ?? "—"}</span></div>
          <div className="metric-caption">Save íntegro, carteira e equipamentos validados</div>
        </Card>
        <Card className="metric-card">
          <div className="metric-head"><span>Saves corrompidos</span><span className="metric-icon"><ShieldAlert size={17} /></span></div>
          <div className="metric-value">{data ? data.summary.corruptedSaves : "—"}</div>
          <div className="metric-caption">{data ? `${data.summary.walletIssues} carteira · ${data.summary.equipmentIssues} equip.` : "Contas impedidas de entrar"}</div>
        </Card>
        <Card className="metric-card">
          <div className="metric-head"><span>Sem personagem</span><span className="metric-icon"><UserX size={17} /></span></div>
          <div className="metric-value">{data ? data.summary.noCharacter : "—"}</div>
          <div className="metric-caption">Contas registradas sem save ativo</div>
        </Card>
        <Card className="metric-card">
          <div className="metric-head"><span>Com backup / Sessões</span><span className="metric-icon"><Database size={17} /></span></div>
          <div className="metric-value">{data ? data.summary.withCheckpoints : "—"}</div>
          <div className="metric-caption">{data ? `${data.summary.activeSessions} sessões persistentes ativas` : "Checkpoints recuperáveis"}</div>
        </Card>
      </div>

      <Card className="panel">
        <div className="panel-head">
          <div>
            <h2>Contas Perdidas, Corrompidas & Incidentes de Acesso</h2>
            <p>Identifique imediatamente quem perdeu a conta, teve save corrompido, falhou ao logar ou tem checkpoint para restauração.</p>
          </div>
          <Button variant="outline" size="icon" aria-label="Atualizar saúde de contas" onClick={() => setLocalRev(v => v + 1)}>
            <RefreshCw size={15} />
          </Button>
        </div>

        {feedback && <p role="status" className="command-feedback" style={{ marginBottom: 12 }}>{feedback}</p>}

        <div className="table-controls">
          <div className="filters">
            <button className={tab === "problems" ? "selected" : ""} onClick={() => setTab("problems")}>
              Contas & Checkpoints ({data?.accounts.length ?? 0})
            </button>
            <button className={tab === "incidents" ? "selected" : ""} onClick={() => setTab("incidents")}>
              Incidentes de login / perda ({data?.recentIncidents.length ?? 0})
            </button>
          </div>
          <div className="search-input">
            <Search size={16} />
            <Input value={query} onChange={e => setQuery(e.target.value)} placeholder="Buscar conta, nome, erro ou checkpoint..." />
          </div>
        </div>

        {tab === "problems" && (
          <div className="flex flex-wrap gap-2 mb-3">
            {([
              ["all", "Todas listadas"],
              ["critical", "Críticas (corrompidas / carteira)"],
              ["no_character", "Sem personagem"],
              ["checkpoints", "Com checkpoint de backup"],
            ] as const).map(([id, label]) => (
              <Button key={id} size="sm" variant={filter === id ? "default" : "outline"} onClick={() => setFilter(id)}>
                {label}
              </Button>
            ))}
          </div>
        )}

        {!data ? (
          <div className="empty-state">{res?.error || "Analisando integridade de todas as contas…"}</div>
        ) : tab === "problems" ? (
          filteredAccounts.length ? (
            <div className="table-scroll">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Conta / Tipo</TableHead>
                    <TableHead>Diagnóstico</TableHead>
                    <TableHead>Checkpoints</TableHead>
                    <TableHead>Sessões</TableHead>
                    <TableHead className="text-right">Recuperação</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredAccounts.map(item => (
                    <TableRow key={item.accountKey}>
                      <TableCell>
                        <button
                          type="button"
                          className="player-name"
                          onClick={() => onOpenPlayer?.(item.ref, item.accountKey, item.name)}
                        >
                          <span className="player-avatar">{item.name.slice(0, 2).toUpperCase()}</span>
                          <span>
                            {item.name}
                            <small>{item.accountKey} · {item.authType} · v{item.version}</small>
                          </span>
                        </button>
                      </TableCell>
                      <TableCell>
                        {item.problems.length ? (
                          <div className="flex flex-col gap-1">
                            {item.problems.map((p, idx) => (
                              <Badge key={idx} variant="outline" className={item.severity === "critical" ? "lc-status critical" : "lc-status warning"}>
                                {p}
                              </Badge>
                            ))}
                          </div>
                        ) : (
                          <Badge variant="outline" className="status-online">Save íntegro</Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        {item.checkpoints.length ? (
                          <div className="flex flex-wrap gap-1">
                            {item.checkpoints.map(cp => (
                              <Badge key={cp} variant="outline">{checkpointLabels[cp] || cp}</Badge>
                            ))}
                          </div>
                        ) : "—"}
                      </TableCell>
                      <TableCell>
                        <b>{item.activeSessions}</b> ativas
                        <small className="cell-sub">{item.status}</small>
                      </TableCell>
                      <TableCell className="text-right">
                        {isOwner && (
                          <div className="flex flex-wrap justify-end gap-1">
                            {item.checkpoints.length > 0 && (
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={busy !== null}
                                onClick={() =>
                                  runRecovery(
                                    item,
                                    { action: "restore_checkpoint", checkpoint: item.checkpoints[0] },
                                    `Restauração do checkpoint ${item.checkpoints[0]}`
                                  )
                                }
                              >
                                <RotateCcw size={13} /> Restaurar
                              </Button>
                            )}
                            {item.saveState === "corrupted" && (
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={busy !== null}
                                onClick={() => {
                                  const name = window.prompt("Nome do personagem para o save recuperado:", item.name !== "Sem personagem" ? item.name : "Aventureiro");
                                  if (!name || name.trim().length < 2) return;
                                  void runRecovery(item, { action: "reset_corrupt_save", name: name.trim() }, "Recuperação de save corrompido");
                                }}
                              >
                                <Wrench size={13} /> Recriar save
                              </Button>
                            )}
                            <Button
                              size="sm"
                              variant="ghost"
                              disabled={busy !== null}
                              onClick={() => runRecovery(item, { action: "revoke_sessions" }, "Revogação de sessões presas / comprometidas")}
                            >
                              <KeyRound size={13} /> Revogar sessões
                            </Button>
                          </div>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <div className="empty-state">Nenhuma conta com problema ou checkpoint encontrada neste filtro.</div>
          )
        ) : filteredIncidents.length ? (
          <div className="ops-log-list">
            {filteredIncidents.map(inc => (
              <details key={inc.id} className="data-detail">
                <summary>
                  <span className={"severity " + inc.severity}>{inc.severity.toUpperCase()}</span>
                  {inc.summary}
                  <span>{when(inc.time)}</span>
                </summary>
                <div className="log-detail">
                  <p>Código: <code>{inc.code}</code> · Categoria: {inc.category} · Conta: <code>{inc.accountKey || "Anônimo / Servidor"}</code></p>
                  <pre>{JSON.stringify(inc.details, null, 2)}</pre>
                </div>
              </details>
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <AlertTriangle size={18} />
            Nenhum incidente de conta ou login registrado recentemente.
          </div>
        )}
      </Card>
    </div>
  );
}
