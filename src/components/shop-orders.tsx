"use client";
// The orders of LOJA ARCANA: the owner checks the Pix in the bank and confirms here; only then the game delivers. Also opens and closes the sale.
import { useState } from "react";
import { Check, Clock, RefreshCw, RotateCcw, Wallet, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { WorldEnv } from "@/lib/world-proxy";
import { useResource, num, when } from "./ops-resource";

type Order = { id: string; code: string; name: string; account: string; ref: string; pack: string; arcana: number; cents: number; status: string; at: number; decidedAt: number | null; actor: string | null };
type Pay = { on: boolean; key: string; name: string; city: string };
type Data = { orders: Order[]; total: number; sums: { status: string; n: number; cents: number }[]; revision: number; manage: boolean; shopOpen: boolean; pay: Pay; founder: { on: boolean } | null };

const TIERS: Record<string, string> = { aurora: "Fundador da Aurora", zenite: "Fundador do Zênite", eterno: "Fundador Eterno" };
const STATUS: Record<string, string> = { pending: "Esperando", paid: "Confirmados", rejected: "Recusados", cancelled: "Cancelados", refunded: "Reembolsados", all: "Todos" };
const ONE: Record<string, string> = { pending: "Esperando pagamento", paid: "Confirmado", rejected: "Recusado", cancelled: "Cancelado pelo jogador", refunded: "Reembolsado" };
const money = (cents: number) => (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const founder = (o: Order) => { const [kind, from, to] = o.pack.split(":"); return kind === "founder" ? (TIERS[to] ?? to) + (from === "none" ? "" : ` (subiu do ${TIERS[from] ?? from})`) : null; };
const what = (o: Order) => founder(o) ?? `${num(o.arcana)} ARCANA`;

function Sale({ data, busy, send }: { data: Data; busy: boolean; send: (body: Record<string, unknown>, target: string, ask: string, done: string) => void }) {
  const [pay, setPay] = useState<Pay>(data.pay), [pack, setPack] = useState(data.founder?.on ?? false);
  const same = JSON.stringify(pay) === JSON.stringify(data.pay) && pack === (data.founder?.on ?? false), field = (k: "key" | "name" | "city", label: string, max: number) => (
    <label style={{ display: "grid", gap: 4, flex: "1 1 180px" }}><small>{label}</small><Input value={pay[k]} maxLength={max} disabled={busy} onChange={e => setPay({ ...pay, [k]: e.target.value })} /></label>);
  return (
    <Card className="panel">
      <div className="panel-head"><div><h2>Venda</h2><p>O jogador recebe o Pix copia e cola com esta chave. Confira letra por letra: é para onde o dinheiro vai.{data.shopOpen ? "" : " A LOJA ARCANA inteira está fechada agora."}</p></div></div>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>{field("key", "Chave Pix", 77)}{field("name", "Nome de quem recebe", 25)}{field("city", "Cidade", 15)}</div>
      <div style={{ display: "flex", gap: 18, flexWrap: "wrap", alignItems: "center", marginTop: 12 }}>
        <label><input type="checkbox" checked={pay.on} disabled={busy} onChange={e => setPay({ ...pay, on: e.target.checked })} /> Receber pagamentos</label>
        {data.founder ? <label><input type="checkbox" checked={pack} disabled={busy} onChange={e => setPack(e.target.checked)} /> Vender o Pacote Fundador</label> : <small>O jogo no ar ainda não tem a venda do Pacote Fundador.</small>}
        <Button disabled={busy || same || !data.founder} onClick={() => send({ action: "update_shop", revision: data.revision, patch: { pay, founder: { on: pack } }, reason: "Venda da loja pelo painel" }, "shop", `Receber pagamentos: ${pay.on ? "SIM" : "não"}\nVender o Pacote Fundador: ${pack ? "SIM" : "não"}\nChave Pix: ${pay.key || "vazia"}\n\nSalvar?`, "Salvo. Os jogadores já veem a mudança.")}>Salvar</Button>
      </div>
    </Card>
  );
}

export function ShopOrders({ environment, revision, onOpenPlayer }: { environment: WorldEnv; revision: number; onOpenPlayer: (ref: string, accountKey: string, name: string) => void }) {
  const [local, setLocal] = useState(0), [status, setStatus] = useState("pending"), [offset, setOffset] = useState(0), [busy, setBusy] = useState(false), [feedback, setFeedback] = useState("");
  const res = useResource<Data>(`/api/admin/shop-orders?environment=${environment}&status=${status}&offset=${offset}`, revision + local), data = res?.data;
  const sum = (s: string) => data?.sums.find(x => x.status === s) ?? { n: 0, cents: 0 };

  async function send(body: Record<string, unknown>, target: string, ask: string, done: string) {
    if (busy || !window.confirm(environment === "production" ? `SERVIDOR OFICIAL\n\n${ask}` : ask)) return;
    setBusy(true); setFeedback("");
    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (environment === "production") { headers["X-Arcana-Confirm-Environment"] = "production"; headers["X-Arcana-Confirm-Target"] = target; }
      const r = await fetch(`/api/admin/shop-orders?environment=${environment}`, { method: "POST", headers, body: JSON.stringify({ requestId: crypto.randomUUID(), ...body }) });
      const out = await r.json();
      if (!r.ok) throw new Error(out.error || "Operação recusada pelo servidor.");
      setFeedback(done);
    } catch (e) { setFeedback(e instanceof Error ? e.message : "Erro de comunicação com o servidor."); } finally { setBusy(false); setLocal(v => v + 1); }
  }
  const confirm = (o: Order) => send({ action: "confirm_order", id: o.id, reason: "Pix conferido no banco" }, o.id, `O Pix de ${money(o.cents)}, código ${o.code}, já caiu no banco?\n\nEntregar ${what(o)} para ${o.name}.`, `${what(o)} entregue para ${o.name}. Se a pessoa estiver fora, recebe ao entrar.`);
  const reject = (o: Order) => send({ action: "reject_order", id: o.id, reason: "Pagamento não encontrado" }, o.id, `Recusar o pedido ${o.code} de ${o.name}? Nada será entregue.`, "Pedido recusado.");
  function refund(o: Order) {
    const reason = window.prompt("Motivo do reembolso (pelo menos 6 letras):")?.trim(); if (!reason) return;
    if (reason.length < 6) return setFeedback("O motivo precisa de pelo menos 6 letras.");
    void send({ action: "refund_order", id: o.id, reason }, o.id, `Desfazer ${what(o)} de ${o.name}?\n\nAs peças e a ARCANA que sobrou saem da conta. O dinheiro (${money(o.cents)}) você devolve pelo banco.`, `Pacote desfeito. Agora devolva ${money(o.cents)} a ${o.name} pelo banco: o painel não movimenta dinheiro.`);
  }

  return (
    <div className="lc-stack">
      <div className="metrics-grid">
        <Card className="metric-card"><div className="metric-head"><span>Esperando você</span><span className="metric-icon"><Clock size={17} /></span></div><div className="metric-value">{data ? num(sum("pending").n) : "—"}</div><div className="metric-caption">{money(sum("pending").cents)} em pedidos abertos</div></Card>
        <Card className="metric-card"><div className="metric-head"><span>Recebido</span><span className="metric-icon"><Wallet size={17} /></span></div><div className="metric-value">{data ? money(sum("paid").cents) : "—"}</div><div className="metric-caption">{num(sum("paid").n)} pedidos confirmados</div></Card>
        <Card className="metric-card"><div className="metric-head"><span>Reembolsado</span><span className="metric-icon"><RotateCcw size={17} /></span></div><div className="metric-value">{data ? money(sum("refunded").cents) : "—"}</div><div className="metric-caption">{num(sum("refunded").n)} pedidos desfeitos</div></Card>
      </div>
      {feedback && <p role="status" className="command-feedback">{feedback}</p>}
      <Card className="panel">
        <div className="panel-head">
          <div><h2>Pedidos</h2><p>Procure o código e o valor no extrato do banco. Só aperte “Pagamento recebido” depois de ver o dinheiro na conta.</p></div>
          <Button variant="outline" size="icon" aria-label="Atualizar pedidos" onClick={() => setLocal(v => v + 1)}><RefreshCw size={15} /></Button>
        </div>
        <div className="table-controls"><div className="filters" style={{ flexWrap: "wrap", height: "auto" }}>
          {Object.entries(STATUS).map(([k, label]) => <button key={k} className={status === k ? "selected" : ""} onClick={() => { setStatus(k); setOffset(0); }}>{label}{k === "all" || !data ? "" : ` (${sum(k).n})`}</button>)}
        </div></div>
        {!data ? <div className="empty-state">{res?.error || "Carregando pedidos…"}</div> : !data.orders.length ? <div className="empty-state">Nenhum pedido aqui.</div> : data.orders.map(o => (
          <div key={o.id} style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", padding: "12px 0", borderTop: "1px solid var(--border)" }}>
            <button type="button" className="player-name" onClick={() => onOpenPlayer(o.ref, o.account, o.name)}><span className="player-avatar">{o.name.slice(0, 2).toUpperCase()}</span><span>{o.name}<small>{o.code}</small></span></button>
            <div style={{ flex: "1 1 220px" }}><strong>{money(o.cents)}</strong> · {what(o)}<br /><small>{ONE[o.status] ?? o.status} · pedido em {when(o.at)}{o.decidedAt ? ` · decidido em ${when(o.decidedAt)}${o.actor ? ` por ${o.actor}` : ""}` : ""}</small></div>
            {data.manage && o.status === "pending" && <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}><Button disabled={busy} onClick={() => confirm(o)}><Check size={14} /> Pagamento recebido</Button><Button variant="outline" disabled={busy} onClick={() => reject(o)}><X size={14} /> Recusar</Button></div>}
            {data.manage && o.status === "paid" && founder(o) && <Button variant="outline" disabled={busy} onClick={() => refund(o)}><RotateCcw size={14} /> Reembolsar</Button>}
          </div>))}
        {data && data.total > 50 && <div style={{ display: "flex", gap: 8, marginTop: 12 }}><Button variant="outline" disabled={!offset} onClick={() => setOffset(Math.max(0, offset - 50))}>Mais novos</Button><Button variant="outline" disabled={offset + 50 >= data.total} onClick={() => setOffset(offset + 50)}>Mais antigos</Button></div>}
      </Card>
      {data?.manage && <Sale key={`${environment}-${data.revision}`} data={data} busy={busy} send={send} />}
    </div>
  );
}
