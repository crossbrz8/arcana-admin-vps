"use client";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Search, Users, RefreshCw, ChevronRight, ShieldCheck, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useResource } from "./ops-resource";
import { GmPlayerModal } from "./gm-player-modal";
import type { PlayableCapabilities } from "./playable-controls";
import type { Role } from "@/lib/roles";
import type { Player as ControlPlayer } from "@/lib/admin-data";
import type { WorldEnv } from "@/lib/world-proxy";

type Environment = "staging" | "production";
type Scope = WorldEnv;
type Status = "online" | "offline" | "reconnecting" | "connected";
type Player = { accountKey: string; name: string | null; characterState: "ready" | "no_character" | "unreadable"; level: number | null; map: string | null; status: Status };
type Directory = { environment: Environment; state: "live" | "unavailable"; registeredTotal: number | null; total: number | null; pageSize: number; offset: number; hasMore: boolean; paginationLimited: boolean; observedAt: string | null; players: Player[] };
type SignedPlayer = ControlPlayer & { saveStatus?: "ready" | "pending_character" | "unreadable" };
type SignedDirectory = { players: SignedPlayer[]; total: number; offset: number; hasMore: boolean; searchIncomplete?: boolean };

const statusNames: Record<Status, string> = { online: "Online", offline: "Offline", reconnecting: "Reconectando", connected: "Conectado, sem jogar" };
const characterNames = { ready: "Personagem criado", no_character: "Sem personagem", unreadable: "Save não legível" };
function labelMap(map: string | null) { return map ? ({ academy: "Academia", field: "Campos de Aurelion", chamber: "Câmara dos Espíritos" } as Record<string, string>)[map] ?? map : "—"; }
const number = (value: number | null) => (value === null ? "—" : value.toLocaleString("pt-BR"));
const isMutationRef = (p: SignedPlayer) => typeof p.id === "string" && /^[a-f0-9]{58,2048}$/.test(p.id) && p.id.length % 2 === 0;

export function PlayerDirectory({
  qa,
  role,
  revision = 0,
  controlledScope,
  onScopeChange,
}: {
  qa: ReactNode;
  role: Role;
  revision?: number;
  controlledScope?: Scope;
  onScopeChange?: (scope: Scope) => void;
}) {
  const [internalScope, setInternalScope] = useState<Scope>("staging");
  const scope = controlledScope ?? internalScope;
  const [data, setData] = useState<Directory | null>(null);
  const [error, setError] = useState(false);
  const [offset, setOffset] = useState(0);
  const [status, setStatus] = useState("all");
  const [draft, setDraft] = useState("");
  const [query, setQuery] = useState("");
  const [refresh, bump] = useState(0);
  const [selected, setSelected] = useState<SignedPlayer | null>(null);

  const allowControl = scope !== "qa" && (role === "owner" || role === "moderator");
  const cap = useResource<PlayableCapabilities>(allowControl ? "/api/admin/playable-control?op=capabilities&environment=" + scope : null, revision + refresh);
  const config = allowControl && cap?.data?.environment === (scope === "production" ? "production" : "playable-test") && cap.data.role === role ? cap.data : null;
  const signedRes = useResource<SignedDirectory>(
    config ? "/api/admin/playable-control?" + new URLSearchParams({ environment: scope, op: "players", q: query, status, offset: String(offset) }) : null,
    revision + refresh
  );
  const signed = config && signedRes?.data && signedRes.data.offset === offset && Array.isArray(signedRes.data.players) && signedRes.data.players.every(isMutationRef) ? signedRes.data : null;

  useEffect(() => {
    if (scope === "qa") return;
    const controller = new AbortController();
    let alive = true;
    const params = new URLSearchParams({ environment: scope, offset: String(offset), status, q: query });
    void fetch("/api/admin/player-directory?" + params, { cache: "no-store", signal: AbortSignal.any([controller.signal, AbortSignal.timeout(7500)]) })
      .then(async r => {
        if (!r.ok) throw Error("unavailable");
        const value = (await r.json()) as Directory;
        if (value.environment !== scope) throw Error("mismatch");
        if (alive) { setData(value); setError(false); }
      })
      .catch(() => { if (alive) { setData(null); setError(true); } });
    return () => { alive = false; controller.abort(); };
  }, [scope, offset, status, query, revision, refresh]);

  const select = (s: Scope) => {
    if (scope === s) return;
    setSelected(null); setData(null); setError(false); setOffset(0); setDraft(""); setQuery(""); setStatus("all");
    setInternalScope(s);
    onScopeChange?.(s);
  };
  const resetData = () => { setData(null); setError(false); };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (query !== draft.trim() || offset !== 0) { resetData(); setOffset(0); setQuery(draft.trim()); }
    else { resetData(); bump(v => v + 1); }
  };

  const live = data?.environment === scope && data.state === "live";
  const shown = live ? data : null;
  const resultTotal = signed?.total ?? shown?.total ?? null;
  const registeredTotal = shown?.registeredTotal ?? (signed && query === "" && status === "all" ? signed.total : null);
  const signedCount = signed?.players.length ?? 0;
  const readonlyCount = shown?.players.length ?? 0;
  const count = signed ? signedCount : readonlyCount;
  const paging = signed ? { offset: signed.offset, pageSize: 50, hasMore: signed.hasMore, paginationLimited: false } : shown;

  return (
    <section className="lc-stack" aria-label="Diretório de jogadores">
      <Card className="panel">
        <div className="panel-head">
          <div>
            <h2>Jogadores & Estúdio GM</h2>
            <p>Clique em qualquer jogador para abrir o Estúdio GM completo (dar qualquer item, montaria, visual, moeda, nível, classe, timeline e recuperação).</p>
          </div>
          {role === "owner" && <Badge variant="outline" className="environment-badge"><Sparkles size={12} /> GM Studio Ativo</Badge>}
        </div>
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Ambiente dos jogadores">
          {([["staging", "Homologação"], ["production", "Oficial"], ["qa", "QA administrativo"]] as const).map(([id, label]) => (
            <Button key={id} role="tab" aria-selected={scope === id} variant={scope === id ? "default" : "outline"} onClick={() => select(id)}>
              {label}
            </Button>
          ))}
        </div>
      </Card>

      {scope === "qa" ? (
        <>
          <div className="preview-notice">Contas e controles do ambiente QA. Não são os jogadores da homologação jogável nem do oficial.</div>
          {qa}
        </>
      ) : (
        <>
          <div className="metrics-grid two">
            <Card className="metric-card">
              <div className="metric-head">Contas cadastradas <Users size={17} /></div>
              <div className="metric-value">{number(registeredTotal)}</div>
              <div className="metric-caption">{scope === "staging" ? "Servidor de teste jogável" : "Jogo oficial"}</div>
              {shown?.observedAt && <small className="cell-sub">Verificado {new Date(shown.observedAt).toLocaleTimeString("pt-BR")}</small>}
            </Card>
            <Card className="metric-card">
              <div className="metric-head">Resultados da consulta</div>
              <div className="metric-value">{number(resultTotal)}</div>
              <div className="metric-caption">Inclui contas sem personagem criado e saves corrompidos</div>
            </Card>
          </div>

          <Card className="panel">
            <div className="panel-head">
              <div>
                <h2>Lista de contas</h2>
                <p>{signed ? "Clique no jogador para abrir o Estúdio GM, inventário, timeline completa e recuperação." : "Somente leitura. Atualize para conferir a situação mais recente."}</p>
              </div>
              <Button variant="outline" size="icon" aria-label="Atualizar lista de jogadores" onClick={() => { resetData(); bump(v => v + 1); }}>
                <RefreshCw size={16} />
              </Button>
            </div>

            {scope === "production" && (
              <p role="status" className="safe-note mb-3">
                <ShieldCheck size={16} />
                {signed
                  ? config?.readOnly === false
                    ? "OFICIAL · alterações afetam os jogadores reais (confirmação obrigatória em cada ação)."
                    : "OFICIAL · somente leitura. Nenhuma alteração habilitada."
                  : "Oficial: controles não disponíveis para esta sessão. Nenhuma operação será enviada à homologação."}
              </p>
            )}
            {scope === "staging" && (
              <p className="safe-note mb-3">
                <ShieldCheck size={16} />
                {signed
                  ? "HOMOLOGAÇÃO JOGÁVEL · Estúdio GM completo habilitado neste servidor de teste. Produção não afetada."
                  : allowControl
                    ? "Controle individual indisponível ou em verificação. A lista de leitura não autoriza comandos."
                    : "Somente leitura."}
              </p>
            )}

            <form onSubmit={submit} className="flex flex-wrap items-end gap-2 mb-3">
              <label className="flex-1 min-w-36">
                {signed ? "Nome ou referência administrativa" : "Nome do personagem"}
                <Input maxLength={64} value={draft} onChange={e => setDraft(e.target.value)} placeholder="Buscar por início do nome ou accountKey (20 hex)" />
              </label>
              <Button type="submit" variant="outline"><Search size={15} /> Buscar</Button>
              <label>
                Estado
                <select className="w-full min-h-9 block" value={status} onChange={e => { resetData(); setOffset(0); setStatus(e.target.value); }}>
                  <option value="all">Todos</option>
                  {Object.entries(statusNames).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
                </select>
              </label>
            </form>

            {signed ? (
              <>
                {signedCount ? (
                  <div className="table-scroll">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          {["Personagem / conta", "Estado", "Nível", "Local", "Estúdio GM"].map(h => <TableHead key={h}>{h}</TableHead>)}
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {signed.players.map(p => (
                          <TableRow key={p.id}>
                            <TableCell>
                              <button type="button" className="player-name" onClick={() => setSelected(p)}>
                                <span className="player-avatar">{(p.name || "?").slice(0, 2).toUpperCase()}</span>
                                <span>
                                  <b>{p.name || "Sem personagem"}</b>
                                  <small>{p.accountKey}</small>
                                  {p.saveStatus === "pending_character" && <small className="cell-sub">Sem personagem</small>}
                                  {p.saveStatus === "unreadable" && <small className="cell-sub" style={{ color: "#ef777e" }}>Save corrompido!</small>}
                                </span>
                              </button>
                            </TableCell>
                            <TableCell>
                              <Badge variant="outline" className={p.suspended ? "lc-status critical" : p.status === "online" ? "status-online" : "status-offline"}>
                                {statusNames[p.status]}{p.suspended ? " · Banido/Suspenso" : ""}
                              </Badge>
                            </TableCell>
                            <TableCell>{p.level ?? "—"}</TableCell>
                            <TableCell>{p.region ?? "—"}</TableCell>
                            <TableCell>
                              <Button variant="outline" size="sm" aria-label={"Abrir " + (p.name || p.accountKey)} onClick={() => setSelected(p)}>
                                Gerenciar <ChevronRight size={15} />
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                ) : (
                  <div className="empty-state">Nenhuma conta corresponde a esta consulta.</div>
                )}
                {signed.searchIncomplete && <p className="metric-caption">A indexação das contas ainda está em andamento; a busca pode não estar completa.</p>}
              </>
            ) : !shown ? (
              <div className="empty-state">{error || data?.state === "unavailable" ? "Diretório indisponível neste ambiente. Nenhuma contagem confirmada." : "Consultando o servidor..."}</div>
            ) : shown.players.length ? (
              <div className="table-scroll">
                <Table>
                  <TableHeader>
                    <TableRow>{["Personagem / conta", "Estado", "Nível", "Local"].map(h => <TableHead key={h}>{h}</TableHead>)}</TableRow>
                  </TableHeader>
                  <TableBody>
                    {shown.players.map(p => (
                      <TableRow key={p.accountKey}>
                        <TableCell>
                          <b>{p.name ?? (p.characterState === "no_character" ? "Sem personagem" : "Conta " + p.accountKey.slice(0, 8))}</b>
                          <small className="cell-sub">{p.accountKey}</small>
                          {p.characterState !== "ready" && <small className="cell-sub">{characterNames[p.characterState]}</small>}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className={p.status === "online" ? "status-online" : "status-offline"}>{statusNames[p.status]}</Badge>
                        </TableCell>
                        <TableCell>{p.level ?? "—"}</TableCell>
                        <TableCell>{labelMap(p.map)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            ) : (
              <div className="empty-state">Nenhuma conta corresponde a esta consulta.</div>
            )}

            {paging && (
              <>
                <div className="pagination">
                  <Button variant="outline" disabled={offset === 0} onClick={() => { resetData(); setOffset(Math.max(0, offset - paging.pageSize)); }}>Anterior</Button>
                  <span>{count ? paging.offset + 1 : 0}-{paging.offset + count} / {resultTotal}</span>
                  <Button variant="outline" disabled={!paging.hasMore} onClick={() => { resetData(); setOffset(offset + paging.pageSize); }}>Próxima</Button>
                </div>
                {paging.paginationLimited && <p className="metric-caption">Limite de paginação atingido. Refine a busca.</p>}
              </>
            )}
          </Card>

          {selected && (
            <GmPlayerModal
              playerRef={selected.id}
              accountKey={selected.accountKey || ""}
              initialName={selected.name || "Sem personagem"}
              environment={scope}
              role={role}
              onClose={() => setSelected(null)}
              onMutated={() => bump(v => v + 1)}
            />
          )}
        </>
      )}
    </section>
  );
}
