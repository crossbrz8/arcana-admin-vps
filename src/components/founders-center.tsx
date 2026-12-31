"use client";
// The Founder Pack: who bought it, who is trying it in the beta, and the opening of the world. The rules live in the game (server/founders.mjs).
import { useState } from "react";
import { Crown, FlaskConical, RefreshCw, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { WorldEnv } from "@/lib/world-proxy";
import { useResource } from "./ops-resource";

type Founder = { tier: string; kind: string; number: number | null };
type Tier = { id: string; name: string; cents: number; arcana: number; pass: boolean };
type Row = Founder & { since: string; by: string; note: string; delivered: boolean; player: { id: string; name: string; level: number | null; accountKey: string } | null };
type Data = { founders: Row[]; tiers: Tier[]; epoch: number; capabilities: { manage: boolean } };

const NAMES: Record<string, string> = { aurora: "Fundador da Aurora", zenite: "Fundador do Zênite", eterno: "Fundador Eterno" };
const money = (cents: number) => (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export const founderLabel = (f: Founder) => `${NAMES[f.tier] ?? f.tier}${f.number ? ` nº ${f.number}` : ""}${f.kind === "test" ? " (teste)" : ""}`;

/** Beside the other quick actions of a player: which pack, bought or lent, and the button that delivers it. */
export function FounderControl({ founder, busy, name, onSend }: { founder: Founder | null; busy: boolean; name: string; onSend: (payload: Record<string, unknown>, confirm?: string) => void }) {
  const [tier, setTier] = useState(founder?.tier ?? "aurora"), [kind, setKind] = useState(founder?.kind ?? "test");
  const bought = founder?.kind === "sale", same = founder?.tier === tier && founder?.kind === kind;
  return (
    <>
      <select aria-label="Pacote Fundador" value={tier} disabled={busy} onChange={e => setTier(e.target.value)}>
        {Object.entries(NAMES).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
      </select>
      <select aria-label="Tipo de entrega" value={kind} disabled={busy} onChange={e => setKind(e.target.value)}>
        {!bought && <option value="test">Teste do beta</option>}
        <option value="sale">Comprou</option>
      </select>
      <Button size="sm" variant="outline" disabled={busy || same} onClick={() => onSend({ action: "set_founder", tier, kind }, `Entregar ${NAMES[tier]} (${kind === "sale" ? "comprado" : "teste do beta"}) a ${name}?`)}>
        <Crown size={14} /> {founder ? "Mudar pacote" : "Entregar pacote"}
      </Button>
      {founder && (
        <Button size="sm" variant="outline" disabled={busy} onClick={() => onSend({ action: "set_founder", tier: "none", kind: founder.kind }, `Tirar ${founderLabel(founder)} de ${name}? As peças e a ARCANA que sobrou saem da conta.`)}>
          {bought ? "Desfazer compra" : "Recolher teste"}
        </Button>
      )}
    </>
  );
}

export function FoundersCenter({ environment, revision, onOpenPlayer }: { environment: WorldEnv; revision: number; onOpenPlayer: (ref: string, accountKey: string, name: string) => void }) {
  const [local, setLocal] = useState(0), [kind, setKind] = useState<"sale" | "test">("sale"), [word, setWord] = useState(""), [busy, setBusy] = useState(false), [feedback, setFeedback] = useState("");
  const res = useResource<Data>(`/api/admin/world?environment=${environment}&op=founders`, revision + local), data = res?.data;
  const of = (k: string) => data?.founders.filter(f => f.kind === k) ?? [], sold = of("sale"), rows = of(kind);
  const price = (id: string) => data?.tiers.find(t => t.id === id)?.cents ?? 0;

  async function open() {
    if (busy || !data || word.trim() !== "ABRIR") return;
    if (environment === "production" && window.prompt("SERVIDOR OFICIAL · Digite exatamente: OFICIAL FUNDADORES") !== "OFICIAL FUNDADORES") return;
    setBusy(true); setFeedback("");
    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (environment === "production") { headers["X-Arcana-Confirm-Environment"] = "production"; headers["X-Arcana-Confirm-Target"] = "founders"; }
      const r = await fetch(`/api/admin/world?environment=${environment}`, { method: "POST", headers, body: JSON.stringify({ requestId: crypto.randomUUID(), action: "open_founders", ref: "founders", epoch: data.epoch, reason: "Abertura oficial do jogo" }) });
      const out = await r.json();
      if (!r.ok) throw new Error(out.error || "Operação recusada pelo servidor.");
      setFeedback(`Pronto: ${out.kept} fundadores recebem tudo de novo e ${out.ended} testes terminaram.`); setWord(""); setLocal(v => v + 1);
    } catch (e) { setFeedback(e instanceof Error ? e.message : "Erro de comunicação com o servidor."); } finally { setBusy(false); }
  }

  return (
    <div className="lc-stack">
      <div className="metrics-grid">
        <Card className="metric-card"><div className="metric-head"><span>Vendido</span><span className="metric-icon"><Wallet size={17} /></span></div><div className="metric-value">{data ? money(sold.reduce((n, f) => n + price(f.tier), 0)) : "—"}</div><div className="metric-caption">Soma dos pacotes marcados como comprados</div></Card>
        <Card className="metric-card"><div className="metric-head"><span>Fundadores</span><span className="metric-icon"><Crown size={17} /></span></div><div className="metric-value">{data ? sold.length : "—"}</div><div className="metric-caption">{data?.tiers.map(t => `${t.name.replace(/^Fundador (d[ao] )?/, "")}: ${sold.filter(f => f.tier === t.id).length}`).join(" · ")}</div></Card>
        <Card className="metric-card"><div className="metric-head"><span>Em teste no beta</span><span className="metric-icon"><FlaskConical size={17} /></span></div><div className="metric-value">{data ? of("test").length : "—"}</div><div className="metric-caption">Terminam sozinhos na abertura oficial</div></Card>
      </div>
      <Card className="panel">
        <div className="panel-head">
          <div><h2>Pacote Fundador</h2><p>Para entregar, abra o jogador na lista de jogadores e use “Entregar pacote”. Quem está jogando recebe na hora; os outros, ao entrar.</p></div>
          <Button variant="outline" size="icon" aria-label="Atualizar fundadores" onClick={() => setLocal(v => v + 1)}><RefreshCw size={15} /></Button>
        </div>
        <div className="table-controls"><div className="filters">
          <button className={kind === "sale" ? "selected" : ""} onClick={() => setKind("sale")}>Compraram ({sold.length})</button>
          <button className={kind === "test" ? "selected" : ""} onClick={() => setKind("test")}>Em teste ({of("test").length})</button>
        </div></div>
        {!data ? <div className="empty-state">{res?.error || "Carregando fundadores…"}</div> : !rows.length ? <div className="empty-state">Ninguém ainda.</div> : (
          <div className="table-scroll"><Table>
            <TableHeader><TableRow><TableHead>Jogador / Conta</TableHead><TableHead>Pacote</TableHead><TableHead>Situação</TableHead><TableHead>Anotação</TableHead><TableHead>Desde</TableHead></TableRow></TableHeader>
            <TableBody>{rows.map(f => (
              <TableRow key={f.player?.accountKey ?? f.since}>
                <TableCell>{f.player ? <button type="button" className="player-name" onClick={() => onOpenPlayer(f.player!.id, f.player!.accountKey, f.player!.name)}><span className="player-avatar">{f.player.name.slice(0, 2).toUpperCase()}</span><span>{f.player.name}<small>{f.player.accountKey}</small></span></button> : "Conta apagada"}</TableCell>
                <TableCell>{founderLabel(f)}</TableCell><TableCell>{f.delivered ? "Entregue" : "Falta entrar no jogo"}</TableCell><TableCell>{f.note}</TableCell><TableCell>{new Date(f.since).toLocaleDateString("pt-BR")}</TableCell>
              </TableRow>))}</TableBody>
          </Table></div>
        )}
      </Card>
      <Card className="panel">
        <div className="panel-head"><div><h2>Abertura oficial do jogo</h2><p>Use uma vez, depois de apagar os personagens do beta. Os testes terminam e quem comprou recebe a ARCANA e o passe de novo. As peças voltam sozinhas.</p></div></div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <Input aria-label="Escreva ABRIR para liberar" placeholder="Escreva ABRIR para liberar" value={word} onChange={e => setWord(e.target.value)} style={{ maxWidth: 260 }} />
          <Button variant="outline" disabled={busy || !data?.capabilities.manage || word.trim() !== "ABRIR"} onClick={open}>Abrir o mundo oficial</Button>
        </div>
        {feedback && <p role="status" className="command-feedback" style={{ marginTop: 12 }}>{feedback}</p>}
      </Card>
    </div>
  );
}
