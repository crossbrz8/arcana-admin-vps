"use client";
import { useMemo, useState } from "react";
import { Ban, Clock3, MessageSquareOff, ShieldCheck, Search, RefreshCw, Undo2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useResource, when } from "./ops-resource";
import type { WorldEnv } from "@/lib/world-proxy";
import type { Role } from "@/lib/roles";

type ActiveSanction = {
  ref: string;
  accountKey: string;
  name: string;
  status: string;
  permanent?: boolean;
  until: string | null;
  remainingMs: number | null;
  reason: string;
  actor: string | null;
  appliedAt: string | null;
};

type SanctionHistory = {
  id: string;
  time: string;
  actor: string;
  action: string;
  accountKey: string;
  reason: string;
  result: Record<string, unknown>;
};

type SanctionsData = {
  asOf: string;
  counts: {
    permanentBans: number;
    temporarySuspensions: number;
    activeMutes: number;
    totalHistory: number;
  };
  bans: ActiveSanction[];
  suspensions: ActiveSanction[];
  mutes: ActiveSanction[];
  history: SanctionHistory[];
  offset: number;
  hasMore: boolean;
};

const actionNames: Record<string, string> = {
  ban_permanent: "Banimento permanente",
  make_gm: "Conta virou GM",
  remove_gm: "Conta deixou de ser GM",
  make_streamer: "Conta virou streamer verificado",
  remove_streamer: "Conta perdeu o selo de streamer",
  set_founder: "Pacote Fundador alterado",
  open_founders: "Pacote Fundador: abertura do mundo",
  suspend: "Suspensão temporária",
  unsuspend: "Desbloqueio / Unban",
  kick: "Desconectado (Kick)",
  mod_mute: "Silenciado (Denúncia)",
  mod_unmute: "Silêncio removido",
  mute_player: "Silenciado (Direto)",
  unmute_player: "Silêncio removido",
};

function fmtRemaining(ms: number | null) {
  if (ms == null) return "Permanente";
  if (ms <= 0) return "Expirando";
  const hours = Math.floor(ms / 3600000);
  const mins = Math.floor((ms % 3600000) / 60000);
  if (hours >= 24) return `${Math.floor(hours / 24)}d ${hours % 24}h`;
  return `${hours}h ${mins}m`;
}

export function SanctionsCenter({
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
  const [tab, setTab] = useState<"bans" | "suspensions" | "mutes" | "history">("bans");
  const [query, setQuery] = useState("");
  const [offset, setOffset] = useState(0);
  const [localRev, setLocalRev] = useState(0);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState("");

  const res = useResource<SanctionsData>(
    `/api/admin/world?environment=${environment}&op=sanctions&offset=${offset}`,
    revision + localRev
  );
  const data = res?.data;
  const canModerate = role === "owner" || role === "moderator";

  const activeList = useMemo(() => {
    if (!data) return [];
    const base = tab === "bans" ? data.bans : tab === "suspensions" ? data.suspensions : data.mutes;
    const q = query.trim().toLowerCase();
    if (!q) return base;
    return base.filter(x => [x.name, x.accountKey, x.reason, x.actor || ""].join(" ").toLowerCase().includes(q));
  }, [data, tab, query]);

  const filteredHistory = useMemo(() => {
    if (!data) return [];
    const q = query.trim().toLowerCase();
    if (!q) return data.history;
    return data.history.filter(x => [x.accountKey, x.reason, x.actor, actionNames[x.action] || x.action].join(" ").toLowerCase().includes(q));
  }, [data, query]);

  async function liftSanction(item: ActiveSanction, action: "unsuspend" | "unmute_player") {
    if (busyKey) return;
    if (environment === "production") {
      const check = window.prompt(`CONFIRMAÇÃO OFICIAL: Digite OFICIAL ${item.accountKey} para remover a sanção de ${item.name}:`);
      if (check !== `OFICIAL ${item.accountKey}`) return;
    }
    const reason = window.prompt("Justificativa para remoção da sanção (mín. 6 caracteres):", "Revisão administrativa concluída");
    if (!reason || reason.trim().length < 6) return;

    setBusyKey(item.accountKey + action);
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
          action,
          ref: item.ref,
          reason: reason.trim(),
        }),
      });
      const out = await r.json();
      if (!r.ok) throw new Error(out.error || "Falha ao remover sanção.");
      setFeedback(`Sanção removida de ${item.name} (${item.accountKey}).`);
      setLocalRev(v => v + 1);
    } catch (e) {
      setFeedback(e instanceof Error ? e.message : "Erro ao remover sanção.");
    } finally {
      setBusyKey(null);
    }
  }

  return (
    <div className="lc-stack">
      <div className="metrics-grid">
        <Card className="metric-card">
          <div className="metric-head"><span>Banidos permanentemente</span><span className="metric-icon"><Ban size={17} /></span></div>
          <div className="metric-value">{data ? data.counts.permanentBans : "—"}</div>
          <div className="metric-caption">Contas bloqueadas sem expiração</div>
        </Card>
        <Card className="metric-card">
          <div className="metric-head"><span>Suspensões ativas</span><span className="metric-icon"><Clock3 size={17} /></span></div>
          <div className="metric-value">{data ? data.counts.temporarySuspensions : "—"}</div>
          <div className="metric-caption">Bloqueios temporários em andamento</div>
        </Card>
        <Card className="metric-card">
          <div className="metric-head"><span>Chats silenciados</span><span className="metric-icon"><MessageSquareOff size={17} /></span></div>
          <div className="metric-value">{data ? data.counts.activeMutes : "—"}</div>
          <div className="metric-caption">Jogadores impedidos de falar no chat/whisper</div>
        </Card>
        <Card className="metric-card">
          <div className="metric-head"><span>Histórico de sanções</span><span className="metric-icon"><ShieldCheck size={17} /></span></div>
          <div className="metric-value">{data ? data.counts.totalHistory : "—"}</div>
          <div className="metric-caption">Total registrado na trilha auditada</div>
        </Card>
      </div>

      <Card className="panel">
        <div className="panel-head">
          <div>
            <h2>Central de Banimentos & Punições</h2>
            <p>Veja exatamente quem foi banido, suspenso ou silenciado, o motivo, quem aplicou e desbloqueie com 1 clique.</p>
          </div>
          <Button variant="outline" size="icon" aria-label="Atualizar sanções" onClick={() => setLocalRev(v => v + 1)}>
            <RefreshCw size={15} />
          </Button>
        </div>

        {feedback && <p role="status" className="command-feedback" style={{ marginBottom: 12 }}>{feedback}</p>}

        <div className="table-controls">
          <div className="filters">
            {([
              ["bans", `Banidos (${data?.counts.permanentBans ?? 0})`],
              ["suspensions", `Suspensos (${data?.counts.temporarySuspensions ?? 0})`],
              ["mutes", `Silenciados (${data?.counts.activeMutes ?? 0})`],
              ["history", `Histórico (${data?.counts.totalHistory ?? 0})`],
            ] as const).map(([id, label]) => (
              <button key={id} className={tab === id ? "selected" : ""} onClick={() => setTab(id)}>
                {label}
              </button>
            ))}
          </div>
          <div className="search-input">
            <Search size={16} />
            <Input value={query} onChange={e => setQuery(e.target.value)} placeholder="Buscar jogador, conta, motivo ou staff..." />
          </div>
        </div>

        {!data ? (
          <div className="empty-state">{res?.error || "Carregando sanções do servidor…"}</div>
        ) : tab !== "history" ? (
          activeList.length ? (
            <div className="table-scroll">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Jogador / Conta</TableHead>
                    <TableHead>Restante / Expira</TableHead>
                    <TableHead>Motivo</TableHead>
                    <TableHead>Aplicado por</TableHead>
                    <TableHead className="text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {activeList.map(item => (
                    <TableRow key={item.accountKey + tab}>
                      <TableCell>
                        <button
                          type="button"
                          className="player-name"
                          onClick={() => onOpenPlayer?.(item.ref, item.accountKey, item.name)}
                        >
                          <span className="player-avatar">{item.name.slice(0, 2).toUpperCase()}</span>
                          <span>
                            {item.name}
                            <small>{item.accountKey}</small>
                          </span>
                        </button>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={item.permanent ? "lc-status critical" : "lc-status warning"}>
                          {fmtRemaining(item.remainingMs)}
                        </Badge>
                        {item.until && <small className="cell-sub">Até {when(item.until)}</small>}
                      </TableCell>
                      <TableCell>{item.reason}</TableCell>
                      <TableCell>
                        {item.actor || "—"}
                        {item.appliedAt && <small className="cell-sub">{when(item.appliedAt)}</small>}
                      </TableCell>
                      <TableCell className="text-right">
                        {canModerate && (!item.permanent || role === "owner") && (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={busyKey !== null}
                            onClick={() => liftSanction(item, tab === "mutes" ? "unmute_player" : "unsuspend")}
                          >
                            <Undo2 size={14} /> {tab === "mutes" ? "Desmutar" : "Remover ban"}
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <div className="empty-state">Nenhuma conta nesta lista no momento.</div>
          )
        ) : filteredHistory.length ? (
          <>
            <div className="table-scroll">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Data / Hora</TableHead>
                    <TableHead>Ação</TableHead>
                    <TableHead>Conta</TableHead>
                    <TableHead>Motivo</TableHead>
                    <TableHead>Operador</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredHistory.map(h => (
                    <TableRow key={h.id}>
                      <TableCell>{when(h.time)}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className={h.action === "ban_permanent" ? "lc-status critical" : h.action.includes("un") ? "status-online" : "lc-status warning"}>
                          {actionNames[h.action] || h.action}
                        </Badge>
                      </TableCell>
                      <TableCell><code>{h.accountKey}</code></TableCell>
                      <TableCell>{h.reason}</TableCell>
                      <TableCell>{h.actor}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <div className="pagination">
              <Button variant="outline" disabled={!offset} onClick={() => setOffset(Math.max(0, offset - 50))}>Anterior</Button>
              <span>{offset + 1}–{offset + data.history.length}</span>
              <Button variant="outline" disabled={!data.hasMore} onClick={() => setOffset(offset + 50)}>Próxima</Button>
            </div>
          </>
        ) : (
          <div className="empty-state">Nenhum registro no histórico de sanções.</div>
        )}
      </Card>
    </div>
  );
}
