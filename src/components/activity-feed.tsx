"use client";
import { useState } from "react";
import { Activity, RefreshCw, Search } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useResource, when } from "./ops-resource";
import type { WorldEnv } from "@/lib/world-proxy";

type ActivityEntry = {
  id: number;
  time: string;
  accountKey: string | null;
  playerName: string | null;
  category: string;
  code: string;
  severity: string;
  summary: string;
  details: Record<string, unknown>;
};

type ActivityResponse = {
  entries: ActivityEntry[];
  total: number;
  offset: number;
  hasMore: boolean;
  counts: { category: string; count: number }[];
  retentionDays: number;
};

export const ACTIVITY_LABELS: Record<string, string> = {
  auth: "Login / Sessão",
  character: "Personagem",
  economy: "Economia",
  inventory: "Inventário",
  combat: "Combate / Dungeon",
  world: "Mundo / Mapa",
  social: "Social / Chat",
  moderation: "Moderação",
  admin: "Admin / GM",
  account: "Conta",
};

export function ActivityFeed({
  environment,
  revision = 0,
  compact = false,
}: {
  environment: WorldEnv;
  revision?: number;
  compact?: boolean;
}) {
  const [category, setCategory] = useState("");
  const [severity, setSeverity] = useState("");
  const [draft, setDraft] = useState("");
  const [query, setQuery] = useState("");
  const [offset, setOffset] = useState(0);
  const [localRev, setLocalRev] = useState(0);

  const params = new URLSearchParams({
    environment,
    op: "activity",
    offset: String(offset),
    ...(category ? { category } : {}),
    ...(severity ? { severity } : {}),
    ...(query ? { q: query } : {}),
  });

  const res = useResource<ActivityResponse>("/api/admin/world?" + params.toString(), revision + localRev);
  const data = res?.data;

  const visibleEntries = compact ? (data?.entries.slice(0, 12) ?? []) : (data?.entries ?? []);

  return (
    <Card className="panel">
      <div className="panel-head">
        <div>
          <h2>{compact ? "Feed ao vivo do mundo" : "Atividade Global · Tudo que acontece no servidor"}</h2>
          <p>
            {compact
              ? "Logins, economia, itens, evolução, combate, banimentos e ações GM em tempo real."
              : `Eventos detalhados de cada jogador e administrador (retenção de ${data?.retentionDays ?? 30} dias).`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {data && <Badge variant="outline">{data.total.toLocaleString("pt-BR")} eventos</Badge>}
          <Button variant="outline" size="icon" aria-label="Atualizar atividade" onClick={() => setLocalRev(v => v + 1)}>
            <RefreshCw size={15} />
          </Button>
        </div>
      </div>

      {!compact && data?.counts && data.counts.length > 0 && (
        <div className="ops-metrics">
          {data.counts.map(c => (
            <div key={c.category}>
              <small>{ACTIVITY_LABELS[c.category] || c.category} · 24h</small>
              <b>{c.count.toLocaleString("pt-BR")}</b>
            </div>
          ))}
        </div>
      )}

      {!compact && (
        <div className="table-controls">
          <form
            className="search-input"
            onSubmit={e => {
              e.preventDefault();
              setOffset(0);
              setQuery(draft.trim());
            }}
          >
            <Search size={16} />
            <Input value={draft} onChange={e => setDraft(e.target.value)} placeholder="Filtrar texto, item, código ou ação..." />
          </form>
          <div className="ops-filters" style={{ marginBottom: 0 }}>
            <label>
              Categoria
              <select value={category} onChange={e => { setCategory(e.target.value); setOffset(0); }}>
                <option value="">Todas</option>
                {Object.entries(ACTIVITY_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </select>
            </label>
            <label>
              Severidade
              <select value={severity} onChange={e => { setSeverity(e.target.value); setOffset(0); }}>
                <option value="">Todas</option>
                <option value="info">Info</option>
                <option value="success">Sucesso</option>
                <option value="warning">Aviso</option>
                <option value="error">Erro</option>
              </select>
            </label>
          </div>
        </div>
      )}

      {!data ? (
        <div className="empty-state">{res?.error || "Carregando feed de atividades…"}</div>
      ) : visibleEntries.length ? (
        <div className={compact ? "feed" : "ops-log-list"}>
          {visibleEntries.map(e =>
            compact ? (
              <div className="feed-row" key={e.id}>
                <span className={"event-dot " + (e.severity === "error" ? "warning" : e.severity)} />
                <div>
                  <div>
                    <b>{e.playerName || (e.accountKey ? e.accountKey.slice(0, 10) : "Sistema")}</b> · {e.summary}
                  </div>
                  <small>
                    {when(e.time)} · {ACTIVITY_LABELS[e.category] || e.category} · <code>{e.code}</code>
                  </small>
                </div>
              </div>
            ) : (
              <details key={e.id} className="data-detail">
                <summary>
                  <span className={"severity " + e.severity}>{ACTIVITY_LABELS[e.category] || e.category}</span>
                  <b>{e.playerName || "Sistema"}</b> — {e.summary}
                  <span>{when(e.time)}</span>
                </summary>
                <div className="log-detail">
                  <p>
                    Código: <code>{e.code}</code> · Conta: <code>{e.accountKey || "Servidor"}</code> · {when(e.time)}
                  </p>
                  <pre>{JSON.stringify(e.details, null, 2)}</pre>
                </div>
              </details>
            )
          )}
        </div>
      ) : (
        <div className="empty-state">
          <Activity size={18} />
          Nenhuma atividade registrada neste filtro ainda.
        </div>
      )}

      {!compact && data && (
        <div className="pagination">
          <Button variant="outline" disabled={!offset} onClick={() => setOffset(Math.max(0, offset - 100))}>Anterior</Button>
          <span>{data.total ? offset + 1 : 0}–{offset + data.entries.length} / {data.total}</span>
          <Button variant="outline" disabled={!data.hasMore} onClick={() => setOffset(offset + 100)}>Próxima</Button>
        </div>
      )}
    </Card>
  );
}
