"use client";
import { useCallback, useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createAuthClient } from "better-auth/react";
import {
  Activity, Ban, Bell, BookOpen, ChevronRight, CircleHelp,
  Cloud, Coins, Crown, Globe2, LayoutDashboard, LogOut, MailPlus, Menu, RefreshCw, Search,
  ShieldAlert, ShieldCheck, ShoppingBag, Sparkles, TriangleAlert, Users, Wrench, X, type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { TesterInvites } from "./tester-invites";
import { BackupReadiness } from "./backup-readiness";
import { ServerHealth } from "./server-health";
import { PlayerSearch } from "./player-search";
import { CatalogPanel, Reconciliation, AnnouncementPlanner } from "./studio-ops";
import { Insights } from "./operations-insights";
import { ReportDesk } from "./report-desk";
import { AccessCard } from "./access-card";
import { AuditLog } from "./audit-log";
import { PlayerDirectory } from "./player-directory";
import { WorldPresence } from "./world-presence";
import { LiveOps } from "./live-ops";
import { AnnouncementForm } from "./control-forms";
import { CloudflarePanel } from "./cloudflare-panel";
import { SanctionsCenter } from "./sanctions-center";
import { FoundersCenter } from "./founders-center";
import { ShopOrders } from "./shop-orders";
import { AccountsHealth } from "./accounts-health";
import { ActivityFeed } from "./activity-feed";
import { GmPlayerModal } from "./gm-player-modal";
import { useResource } from "./ops-resource";
import { can, roleNames, type Role } from "@/lib/roles";
import type { DashboardData, Player } from "@/lib/admin-data";
import type { WorldEnv } from "@/lib/world-proxy";
import type { CloudflareSnapshot } from "@/lib/cloudflare-api";

const auth = createAuthClient();

const nav: { title: string; items: { id: string; name: string; icon: LucideIcon }[] }[] = [
  {
    title: "COMANDO AO VIVO",
    items: [
      { id: "overview", name: "Central ao vivo", icon: LayoutDashboard },
      { id: "players", name: "Jogadores & Estúdio GM", icon: Users },
      { id: "invites", name: "Convites de teste", icon: MailPlus },
      { id: "activity", name: "Atividade global", icon: Activity },
      { id: "moderation", name: "Banimentos & Denúncias", icon: Ban },
      { id: "founders", name: "Pacote Fundador", icon: Crown },
      { id: "orders", name: "Pedidos da loja", icon: ShoppingBag },
      { id: "accounts", name: "Contas & Recuperação", icon: Wrench },
    ],
  },
  {
    title: "CONTEÚDO & MUNDO",
    items: [
      { id: "economy", name: "Economia & Catálogo", icon: Coins },
      { id: "world", name: "Mundo & Comunicados", icon: Globe2 },
    ],
  },
  {
    title: "INFRAESTRUTURA",
    items: [
      { id: "cloudflare", name: "Cloudflare & Servidor", icon: Cloud },
      { id: "security", name: "Segurança & Acesso", icon: ShieldCheck },
    ],
  },
];

function visible(page: string, role: Role | null, demo: boolean) {
  if (page === "invites") return role === "owner" && !demo;
  if (demo) return true;
  if (["players", "activity", "accounts"].includes(page)) return can(role, "players");
  if (page === "founders" || page === "orders") return role === "owner";
  if (page === "moderation") return can(role, "reports") || can(role, "players");
  if (page === "economy") return can(role, "analytics") || can(role, "economy");
  if (page === "cloudflare") return can(role, "analytics") || can(role, "ops");
  if (page === "world") return can(role, "players") || can(role, "announce");
  return !!role;
}

const formatter = new Intl.NumberFormat("pt-BR");
const pluralRules = new Intl.PluralRules("pt-BR");
const segmenter =
  typeof Intl !== "undefined" && "Segmenter" in Intl
    ? new Intl.Segmenter("pt-BR", { granularity: "grapheme" })
    : null;
const n = (value: number | null | undefined) => (value == null ? "—" : formatter.format(value));
function plural(count: number, singular: string, pluralWord: string) {
  return `${formatter.format(count)} ${pluralRules.select(count) === "one" ? singular : pluralWord}`;
}
function initials(name: string) {
  const clean = name.trim();
  if (!clean) return "?";
  const words = clean.split(/\s+/).filter(Boolean);
  const firstGrapheme = (word: string) =>
    segmenter
      ? Array.from(segmenter.segment(word))[0]?.segment ?? ""
      : Array.from(word)[0] ?? "";
  if (words.length >= 2) {
    return (firstGrapheme(words[0]) + firstGrapheme(words[words.length - 1])).toUpperCase();
  }
  const graphemes = segmenter
    ? Array.from(segmenter.segment(clean), (s) => s.segment)
    : Array.from(clean);
  return graphemes.slice(0, 2).join("").toUpperCase();
}
function buildSmoothPath(points: [number, number][]) {
  if (points.length === 0) return "";
  if (points.length === 1) return `M ${points[0][0]} ${points[0][1]}`;
  if (points.length === 2) return `M ${points[0][0]} ${points[0][1]} L ${points[1][0]} ${points[1][1]}`;
  let d = `M ${points[0][0]} ${points[0][1]}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];
    const cp1x = p1[0] + (p2[0] - p0[0]) / 6;
    const cp1y = Math.min(158, Math.max(0, p1[1] + (p2[1] - p0[1]) / 6));
    const cp2x = p2[0] - (p3[0] - p1[0]) / 6;
    const cp2y = Math.min(158, Math.max(0, p2[1] - (p3[1] - p1[1]) / 6));
    d += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${p2[0].toFixed(2)} ${p2[1].toFixed(2)}`;
  }
  return d;
}
function formatSeriesTime(raw: string) {
  return raw.includes("T")
    ? new Date(raw).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })
    : raw;
}

function Metric({ label, value, icon: Icon, caption, detail }: { label: string; value: string; icon: LucideIcon; caption: string; detail?: string }) {
  return (
    <Card className="metric-card">
      <CardContent className="p-0">
        <div className="metric-head"><span>{label}</span><span className="metric-icon"><Icon size={15} /></span></div>
        <div className="metric-value">{value}{detail && <span>{detail}</span>}</div>
        <div className="metric-caption">{caption}</div>
      </CardContent>
    </Card>
  );
}

function Chart({ data }: { data: DashboardData }) {
  const [hover, setHover] = useState<number | null>(null);
  const pts = data.series;
  const max = Math.max(24, ...pts.map(p => p.players));
  const peak = pts.length ? Math.max(...pts.map(p => p.players)) : 0;
  const avg = pts.length ? Math.round(pts.reduce((sum, p) => sum + p.players, 0) / pts.length) : 0;
  const curve = useMemo<[number, number][]>(
    () => pts.map((p, i) => [(i * 630) / Math.max(1, pts.length - 1), 158 - (p.players / max) * 158]),
    [pts, max]
  );
  const line = useMemo(() => buildSmoothPath(curve), [curve]);
  const selected = hover === null ? null : pts[hover];
  const activePoint = hover === null ? null : curve[hover];

  // Symmetric, collision-free index-aligned ticks with >= 22% horizontal clearance
  const tickIndices = useMemo(() => {
    const count = pts.length;
    if (count <= 1) return count === 1 ? [0] : [];
    const desired = Math.min(4, count);
    const raw = Array.from(
      new Set(Array.from({ length: desired }, (_, k) => Math.round((k * (count - 1)) / (desired - 1))))
    );
    const last = count - 1;
    return raw.filter((idx, i) => {
      if (i === 0 || idx === last) return true;
      const prevPct = raw[i - 1] / last;
      const pct = idx / last;
      return pct - prevPct >= 0.22 && 1 - pct >= 0.22;
    });
  }, [pts.length]);

  return (
    <Card className="panel studio-framed chart-panel">
      <CardContent className="p-0">
        <div className="panel-head">
          <div><h2>Atividade do servidor</h2><p>Jogadores simultâneos ao longo das últimas 24 horas</p></div>
          <Badge variant="outline" className="neutral-badge">24 horas</Badge>
        </div>
        <div className="panel-body">
          {pts.length ? (
            <div className="chart-area">
              <div className="chart-scale">{[max, Math.round(max * 0.75), Math.round(max * 0.5), Math.round(max * 0.25), 0].map((v, i) => <span key={i}>{v}</span>)}</div>
              <div className="chart-plot">
                <div className="chart-grid" />
                <div className="chart-canvas">
                  <svg viewBox="0 0 630 158" preserveAspectRatio="none" role="img" aria-label="Atividade de jogadores">
                    <defs>
                      <linearGradient id="arcana-area" x1="0" x2="0" y1="0" y2="1">
                        <stop offset="0%" stopColor="#3ecf8e" stopOpacity="0.22" />
                        <stop offset="28%" stopColor="#3ecf8e" stopOpacity="0.11" />
                        <stop offset="60%" stopColor="#3ecf8e" stopOpacity="0.04" />
                        <stop offset="86%" stopColor="#3ecf8e" stopOpacity="0.01" />
                        <stop offset="100%" stopColor="#3ecf8e" stopOpacity="0" />
                      </linearGradient>
                    </defs>
                    <path d={line + " L 630 158 L 0 158 Z"} fill="url(#arcana-area)" />
                    <path d={line} stroke="#3ecf8e" strokeWidth="2" vectorEffect="non-scaling-stroke" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  <div className="chart-points">
                    {activePoint && selected && (
                      <>
                        <span className="chart-crosshair" style={{ left: `${(activePoint[0] / 630) * 100}%` }} />
                        <span
                          className="chart-tooltip"
                          style={{
                            left: `${Math.min(84, Math.max(16, (activePoint[0] / 630) * 100))}%`,
                            top: `${(activePoint[1] / 158) * 100}%`,
                          }}
                        >
                          <small>{formatSeriesTime(selected.time)}</small>
                          <strong><i className="legend-dot" />{plural(selected.players, "jogador", "jogadores")}</strong>
                        </span>
                      </>
                    )}
                    {curve.map(([x, y], i) => (
                      <button
                        type="button"
                        key={i}
                        className="chart-point-btn"
                        data-active={i === hover}
                        style={{ left: `${(x / 630) * 100}%`, top: `${(y / 158) * 100}%` }}
                        onMouseEnter={() => setHover(i)}
                        onMouseLeave={() => setHover(null)}
                        onFocus={() => setHover(i)}
                        onBlur={() => setHover(null)}
                        aria-label={`${formatSeriesTime(pts[i].time)}: ${plural(pts[i].players, "jogador", "jogadores")}`}
                      >
                        <span className="chart-point-dot" />
                      </button>
                    ))}
                  </div>
                </div>
                <div className="chart-time-aligned" aria-hidden="true">
                  {tickIndices.map((idx, pos) => {
                    const pct = (idx / Math.max(1, pts.length - 1)) * 100;
                    const align = pos === 0 ? "start" : pos === tickIndices.length - 1 ? "end" : "center";
                    return (
                      <span
                        key={pts[idx].time}
                        data-align={align}
                        style={{ left: `${pct}%` }}
                      >
                        {formatSeriesTime(pts[idx].time)}
                      </span>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <div className="empty-state">Nenhuma série histórica coletada ainda neste servidor.</div>
          )}
          <div className="chart-foot">
            <span><i className="legend-dot" /> Jogadores online</span>
            <span className="chart-readout">
              {pts.length
                ? `Pico ${formatter.format(peak)} · Média ${formatter.format(avg)}${data.mode === "preview" ? " · Exemplo" : ""}`
                : data.mode === "preview"
                  ? "Exemplo de atividade"
                  : "Dados em tempo real"}
            </span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function PlayerTable({ data, onSelect }: { data: DashboardData; onSelect: (p: Player) => void }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const results = useMemo(
    () => data.players.filter(p => (filter === "all" || filter === p.status) && [p.name, p.spirit, p.region, p.accountKey || ""].join(" ").toLowerCase().includes(query.toLowerCase())),
    [data.players, filter, query]
  );
  return (
    <Card className="panel player-panel">
      <CardContent className="p-0">
        <div className="panel-head">
          <div><h2>Jogadores recentes</h2><p>Clique em qualquer conta para abrir o Estúdio GM e histórico completo</p></div>
          <span className="small-counter">{plural(results.length, "registro", "registros")}</span>
        </div>
        <div className="table-controls">
          <div className="search-input"><Search size={15} /><Input placeholder="Buscar personagem, conta ou espírito..." value={query} onChange={e => setQuery(e.target.value)} /></div>
          <div className="filters" role="group" aria-label="Filtrar por estado">{["all", "online", "offline"].map(v => <button type="button" aria-pressed={filter === v} className={filter === v ? "selected" : ""} key={v} onClick={() => setFilter(v)}>{v === "all" ? "Todos" : v === "online" ? "Online" : "Offline"}</button>)}</div>
        </div>
        {results.length ? (
          <>
            <div className="table-scroll player-table-desktop">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Personagem</TableHead>
                    <TableHead>Espírito / nível</TableHead>
                    <TableHead>Região</TableHead>
                    <TableHead>Estado</TableHead>
                    <TableHead className="text-right">Saldo</TableHead>
                    <TableHead><span className="sr-only">Gerenciar</span></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {results.map(p => (
                    <TableRow key={p.id}>
                      <TableCell>
                        <button type="button" className="player-name" onClick={() => onSelect(p)}>
                          <span className="player-avatar">{initials(p.name)}</span>
                          <span>{p.name}<small>{p.accountKey ?? p.id}{p.suspended ? " · Banido/Suspenso" : ""}</small></span>
                        </button>
                      </TableCell>
                      <TableCell><span>{p.spirit}</span><small className="cell-sub">Nível {p.level}</small></TableCell>
                      <TableCell className="region-cell">{p.region}</TableCell>
                      <TableCell><Badge variant="outline" className={p.suspended ? "lc-status critical" : p.status === "online" ? "status-online" : "status-offline"}><i />{p.suspended ? "Suspenso" : p.status === "online" ? "Online" : "Offline"}</Badge></TableCell>
                      <TableCell className="text-right font-mono text-[12.5px] tabular-nums">
                        {p.balances ? Object.entries(p.balances).map(([id, value]) => <div key={id}>{n(value)} <small className="text-[#848484]">{id === "zeny" ? "legado" : id.toUpperCase()}</small></div>) : n(p.zeny)}
                      </TableCell>
                      <TableCell className="text-right"><Button variant="outline" size="xs" aria-label={`Ver ${p.name}`} onClick={() => onSelect(p)}>GM <ChevronRight size={13} /></Button></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <div className="player-mobile-list" role="list" aria-label="Lista de jogadores">
              {results.map(p => (
                <div className="player-mobile-row" role="listitem" key={p.id}>
                  <div className="player-mobile-top">
                    <button type="button" className="player-name" onClick={() => onSelect(p)}>
                      <span className="player-avatar">{initials(p.name)}</span>
                      <span>{p.name}<small>{p.accountKey ?? p.id}{p.suspended ? " · Suspenso" : ""}</small></span>
                    </button>
                    <Badge variant="outline" className={p.suspended ? "lc-status critical" : p.status === "online" ? "status-online" : "status-offline"}>
                      <i />{p.suspended ? "Suspenso" : p.status === "online" ? "Online" : "Offline"}
                    </Badge>
                  </div>
                  <div className="player-mobile-meta">
                    <span>{p.spirit} · Nv. {p.level}</span>
                    <span>{p.region}</span>
                  </div>
                  <div className="player-mobile-foot">
                    <span className="player-mobile-balance">
                      {p.balances
                        ? Object.entries(p.balances).map(([id, value]) => `${n(value)} ${id === "zeny" ? "legado" : id.toUpperCase()}`).join(" · ")
                        : n(p.zeny)}
                    </span>
                    <Button variant="outline" size="xs" aria-label={`Abrir GM de ${p.name}`} onClick={() => onSelect(p)}>
                      GM <ChevronRight size={13} />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </>
        ) : (
          <div className="empty-state">{query ? "Nenhum jogador corresponde à busca." : "Nenhum jogador retornado pela API."}</div>
        )}
      </CardContent>
    </Card>
  );
}

const ENV_LABELS: Record<WorldEnv, { short: string; full: string; slug: string }> = {
  staging: { short: "Teste", full: "Homologação · Aurelion Teste", slug: "HOMOLOGAÇÃO" },
  production: { short: "Oficial", full: "Oficial · Aurelion Online", slug: "OFICIAL" },
  qa: { short: "QA", full: "QA isolado · Admin QA", slug: "QA ISOLADO" },
};

export function Dashboard({
  initial,
  name,
  role = null,
  accessLogout = false,
  googleLogout = false,
}: {
  initial: DashboardData;
  name: string;
  role?: Role | null;
  accessLogout?: boolean;
  googleLogout?: boolean;
}) {
  const [page, setPage] = useState("overview");
  const [mobile, setMobile] = useState(false);
  const [worldEnv, setWorldEnv] = useState<WorldEnv>(initial.mode === "live" && !googleLogout && !accessLogout ? "qa" : "staging");
  const [modalPlayer, setModalPlayer] = useState<{ ref: string; accountKey: string; name: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const [revision, bump] = useState(0);
  const [snapshot, setSnapshot] = useState<DashboardData | null>(null);
  const [stale, setStale] = useState(false);
  const router = useRouter();

  const data = snapshot ?? initial;
  const demo = data.mode === "preview";
  const connected = data.mode === "live";
  const staging = data.environment === "staging";
  const title = nav.flatMap(s => s.items).find(v => v.id === page)?.name ?? "Central ao vivo";

  // Pull selected world's overview when not in demo mode
  const worldOverview = useResource<DashboardData>(
    !demo && role ? `/api/admin/world?environment=${worldEnv}&op=overview` : null,
    revision
  );
  const sanctionsSummary = useResource<{ counts: { permanentBans: number; temporarySuspensions: number; activeMutes: number } }>(
    !demo && can(role, "players") ? `/api/admin/world?environment=${worldEnv}&op=sanctions` : null,
    revision
  );
  const accountsSummary = useResource<{ summary: { corruptedSaves: number; noCharacter: number; walletIssues: number; totalAccounts: number } }>(
    !demo && can(role, "players") ? `/api/admin/world?environment=${worldEnv}&op=accounts-health` : null,
    revision
  );
  const cfSummary = useResource<CloudflareSnapshot>(
    !demo && can(role, "analytics") ? `/api/admin/cloudflare?range=24h` : null,
    revision
  );

  const worldOverviewData = worldOverview?.data;
  const effectiveData: DashboardData = useMemo(() => {
    if (demo) return data;
    if (worldOverviewData && typeof worldOverviewData.accounts === "number") {
      return {
        ...data,
        ...worldOverviewData,
        mode: "live",
        health: "online",
      };
    }
    return data;
  }, [demo, data, worldOverviewData]);

  const pull = useCallback(async () => {
    if (demo || document.visibilityState === "hidden") return;
    try {
      const res = await fetch("/api/admin/overview?offset=0", { cache: "no-store" });
      if (res.ok) {
        const next = await res.json();
        setSnapshot(next);
        setStale(next.mode !== "live" && !worldOverviewData);
      } else if (res.status === 403) {
        router.push("/login");
      } else {
        setStale(true);
      }
    } catch {
      setStale(true);
    }
  }, [demo, router, worldOverviewData]);

  useEffect(() => {
    if (demo) return;
    const first = setTimeout(() => void pull(), 0);
    const time = setInterval(() => void pull(), 10000);
    return () => { clearTimeout(first); clearInterval(time); };
  }, [demo, pull]);

  const refresh = () => startTransition(() => {
    bump(v => v + 1);
    if (demo) router.refresh();
    else void pull();
  });

  const openModal = (ref: string, accountKey: string, playerName: string) => {
    setModalPlayer({ ref, accountKey, name: playerName });
  };

  const pageDescriptions: Record<string, string> = {
    overview: "Controle unificado do mundo, jogadores online, alertas de banimentos, contas perdidas e Cloudflare.",
    players: "Busque qualquer jogador e abra o Estúdio GM para dar itens, montarias, visuais, moedas, nível, classe e ver tudo que ele fez.",
    invites: "Convide jogadores para o servidor de teste (Homologação), envie por e-mail ou copie o convite e revogue acessos.",
    activity: "Feed em tempo real de tudo que os jogadores e administradores fazem no servidor.",
    orders: "Confirme os Pix da LOJA ARCANA, desfaça um pacote reembolsado e abra ou feche a venda.",
    founders: "Quem comprou, quem está testando no beta, valor vendido e a abertura oficial.",
    moderation: "Quem foi banido, suspenso ou silenciado, histórico de sanções e fila de denúncias.",
    accounts: "Quem perdeu a conta, saves corrompidos, divergências de carteira, falhas de login e restauração de backups.",
    economy: "Fluxo global de RUNAR e ARCANA, reconciliação de ledger e catálogo completo do jogo.",
    world: "Regiões ativas e comunicados globais/agendados.",
    cloudflare: "Telemetria oficial via API da Cloudflare (Workers, Durable Objects, CPU, Erros, WAF) + saúde da simulação do jogo.",
    security: "Controle de acesso administrativo, papéis, sessões e status das integrações.",
  };

  const activeBansCount = (sanctionsSummary?.data?.counts.permanentBans ?? 0) + (sanctionsSummary?.data?.counts.temporarySuspensions ?? 0);
  const brokenAccountsCount = (accountsSummary?.data?.summary.corruptedSaves ?? 0) + (accountsSummary?.data?.summary.walletIssues ?? 0);

  return (
    <div className="dashboard-shell">
      <aside className={mobile ? "sidebar sidebar-open" : "sidebar"}>
        <div className="brand">
          <div className="logo-mark"><Sparkles size={16} /></div>
          <div><strong>Arcana</strong><span>CONTROL</span></div>
          <button type="button" className="mobile-close" onClick={() => setMobile(false)} aria-label="Fechar menu"><X size={20} /></button>
        </div>

        {/* Global Environment Switcher */}
        <div className="env-switcher" role="group" aria-label="Ambiente ativo do painel">
          <div className="env-switcher-head">
            <span>SERVIDOR ATIVO</span>
            <Globe2 size={13} />
          </div>
          <div className="env-pills">
            {(["staging", "production", "qa"] as WorldEnv[]).map(envId => (
              <button
                key={envId}
                type="button"
                className={`${worldEnv === envId ? "active" : ""} ${envId === "production" ? "prod" : ""}`}
                onClick={() => { setWorldEnv(envId); bump(v => v + 1); }}
              >
                {ENV_LABELS[envId].short}
              </button>
            ))}
          </div>
          <small className={`env-switcher-caption ${worldEnv === "production" ? "prod" : ""}`}>
            {ENV_LABELS[worldEnv].full}
          </small>
        </div>

        <nav aria-label="Navegação principal">
          {nav.map(s => (
            <div className="nav-section" key={s.title}>
              <span>{s.title}</span>
              {s.items.filter(item => visible(item.id, role, demo)).map(({ id, name: itemName, icon: Icon }) => (
                <button
                  type="button"
                  aria-current={page === id ? "page" : undefined}
                  key={id}
                  className={page === id ? "nav-link active" : "nav-link"}
                  onClick={() => { setPage(id); setMobile(false); }}
                >
                  {page === id && <span className="nav-indicator" />}
                  <Icon size={16} />
                  <span>{itemName}</span>
                </button>
              ))}
            </div>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="server-pill">
            <i className={effectiveData.mode === "live" ? "pulse-dot" : "pulse-dot inactive"} />
            <div>
              {ENV_LABELS[worldEnv].short} · {effectiveData.mode === "live" ? "operacional" : "desconectado"}
              <small>Workers · Durable Object</small>
            </div>
          </div>
          <div className="profile">
            <span className="profile-avatar">{initials(name)}</span>
            <div><b>{name}</b><small>{role ? roleNames[role] : "Prévia local"}</small></div>
            {!demo && (
              <Button
                size="icon"
                variant="ghost"
                aria-label="Sair"
                onClick={async () => {
                  if (accessLogout) { window.location.assign(new URL("/cdn-cgi/access/logout", window.location.origin).href); return; }
                  if (googleLogout) { const out = await fetch("/auth/google/logout", { method: "POST" }); if (out.ok) window.location.assign(new URL("/login", window.location.origin).href); return; }
                  await auth.signOut();
                  router.push("/login");
                  router.refresh();
                }}
              >
                <LogOut size={16} />
              </Button>
            )}
          </div>
        </div>
      </aside>

      {mobile && <button className="mobile-overlay" aria-label="Fechar menu" onClick={() => setMobile(false)} />}

      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumbs">
            <Button className="mobile-menu" variant="ghost" size="icon" aria-label="Menu" onClick={() => setMobile(true)}><Menu size={18} /></Button>
            <span>{ENV_LABELS[worldEnv].full}</span>
            <span className="crumb-sep" aria-hidden="true">/</span>
            <strong>{title}</strong>
          </div>
          <div className="header-right">
            <Badge variant="outline" className={worldEnv === "production" ? "lc-status critical" : "environment-badge"}>
              <span className="legend-dot" />
              {demo ? "PRÉVIA LOCAL" : worldEnv === "production" ? "OFICIAL · PRODUÇÃO" : worldEnv === "staging" ? "HOMOLOGAÇÃO · TESTE" : "QA ISOLADO"}
            </Badge>
            <Button variant="ghost" size="icon" aria-label="Ir para Banimentos e Denúncias" onClick={() => setPage("moderation")}><Bell size={18} /></Button>
          </div>
        </header>

        <div className="main-inner">
          <div className="page-heading">
            <div>
              <div className="eyebrow">PROJECT ARCANA <span>/</span> {ENV_LABELS[worldEnv].slug}</div>
              <h1>{title}</h1>
              <p>{pageDescriptions[page] || "Administração completa do Project Arcana."}</p>
            </div>
            <Button variant="outline" className="refresh-button" onClick={refresh} disabled={pending}>
              <RefreshCw size={14} className={pending ? "animate-spin" : ""} /> Atualizar
            </Button>
          </div>

          {demo && (
            <div className="preview-notice">
              <ShieldCheck size={16} /><span><b>Prévia de design.</b> Dados fictícios para revisão.</span>
              <Badge variant="outline">SOMENTE LEITURA</Badge>
            </div>
          )}
          {stale && !worldOverview?.data && (
            <div className="preview-notice" role="alert">
              <TriangleAlert size={17} /> Não foi possível confirmar a conexão com o servidor <b>{ENV_LABELS[worldEnv].short}</b>. Verifique o seletor de ambiente ou as credenciais de binding.
            </div>
          )}

          {/* 1. OVERVIEW */}
          {page === "overview" && (
            <>
              {!demo && can(role, "analytics") && <WorldPresence revision={revision} />}

              {!demo && (
                <div className="alert-strip-grid">
                  <button type="button" className="alert-strip-card" onClick={() => setPage("moderation")}>
                    <div>
                      <small>Banidos & Suspensos ({ENV_LABELS[worldEnv].short})</small>
                      <strong>{sanctionsSummary?.data ? activeBansCount : "—"}</strong>
                      <small>{sanctionsSummary?.data ? `${sanctionsSummary.data.counts.permanentBans} permanentes · ${sanctionsSummary.data.counts.activeMutes} silenciados` : "Abrir Central de Banimentos"}</small>
                    </div>
                    <Ban size={22} className="muted" />
                  </button>
                  <button type="button" className="alert-strip-card" onClick={() => setPage("accounts")}>
                    <div>
                      <small>Contas c/ Problema / Perdidas</small>
                      <strong style={{ color: brokenAccountsCount > 0 ? "#ef777e" : undefined }}>{accountsSummary?.data ? brokenAccountsCount : "—"}</strong>
                      <small>{accountsSummary?.data ? `${accountsSummary.data.summary.noCharacter} sem personagem · ${accountsSummary.data.summary.totalAccounts} contas` : "Abrir Saúde & Recuperação"}</small>
                    </div>
                    <ShieldAlert size={22} className="muted" />
                  </button>
                  <button type="button" className="alert-strip-card" onClick={() => setPage("cloudflare")}>
                    <div>
                      <small>Cloudflare Edge (24h)</small>
                      <strong>{cfSummary?.data?.configured ? n(cfSummary.data.workers.totals.requests) : "Configurar"}</strong>
                      <small>{cfSummary?.data?.configured ? `${n(cfSummary.data.workers.totals.errors)} erros · CPU p95: ${cfSummary.data.workers.totals.cpuP95MaxMs ?? "—"} ms` : "Conectar Token API Cloudflare"}</small>
                    </div>
                    <Cloud size={22} className="muted" />
                  </button>
                </div>
              )}

              <div className="metrics-grid" data-count={2 + Math.min(2, (effectiveData.currencies ?? [{ id: "zeny", label: "Saldo legado", total: effectiveData.zeny }]).length)}>
                <Metric label={`Online (${ENV_LABELS[worldEnv].short})`} value={n(effectiveData.online)} detail={effectiveData.capacity !== null ? "/ " + effectiveData.capacity : undefined} icon={Users} caption="Jogadores simultâneos agora" />
                <Metric label="Contas registradas" value={n(effectiveData.accounts)} icon={BookOpen} caption={`Total no mundo ${ENV_LABELS[worldEnv].short}`} />
                {(effectiveData.currencies ?? [{ id: "zeny", label: "Saldo legado", total: effectiveData.zeny }]).slice(0, 2).map(c => (
                  <Metric key={c.id} label={c.label} value={n(c.total)} icon={Coins} caption={c.id === "arcana" ? "Moeda premium em circulação" : c.id === "runar" ? "Moeda de jogo em circulação" : "Total agregado em circulação"} />
                ))}
              </div>

              <div className="overview-panels">
                <Chart data={effectiveData} />
                {!demo && can(role, "players") ? (
                  <ActivityFeed environment={worldEnv} revision={revision} compact />
                ) : demo ? (
                  <Card className="panel studio-framed feed-panel">
                    <CardContent className="p-0">
                      <div className="panel-head">
                        <div><h2>Atividade recente</h2><p>Eventos e sinais do mundo</p></div>
                        <Activity size={16} className="muted" />
                      </div>
                      <div className="panel-body">
                        {effectiveData.logs.length ? (
                          <div className="feed">
                            {effectiveData.logs.map((l, i) => (
                              <div className="feed-row" key={i}>
                                <span className={`event-dot ${l.type}`} />
                                <div>
                                  <div>{l.message}</div>
                                  <small>{l.time}{l.actor ? ` · ${l.actor}` : ""}{l.target ? ` · ${l.target}` : ""}</small>
                                </div>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="empty-state">Nenhum evento disponível.</div>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                ) : (
                  <Card className="panel"><div className="empty-state">Sem permissão para atividade individual.</div></Card>
                )}
              </div>

              {(demo || can(role, "players")) && (
                <PlayerTable
                  data={effectiveData}
                  onSelect={p => openModal(p.id, p.accountKey || p.id, p.name)}
                />
              )}
            </>
          )}

          {/* 2. PLAYERS & GM STUDIO */}
          {page === "players" && (
            demo ? (
              <PlayerTable data={effectiveData} onSelect={() => {}} />
            ) : role === "owner" || role === "moderator" ? (
              <PlayerDirectory
                role={role}
                revision={revision}
                controlledScope={worldEnv}
                onScopeChange={s => setWorldEnv(s)}
                qa={
                  <PlayerSearch
                    connected={connected}
                    revision={revision}
                    onSelect={p => openModal(p.id, p.accountKey || p.id, p.name)}
                  />
                }
              />
            ) : (
              <PlayerSearch
                connected={connected}
                revision={revision}
                onSelect={p => openModal(p.id, p.accountKey || p.id, p.name)}
              />
            )
          )}

          {/* 2b. BETA TESTER INVITES */}
          {page === "invites" && role === "owner" && !demo && <TesterInvites revision={revision} />}

          {/* 3. GLOBAL ACTIVITY & AUDIT */}
          {page === "activity" && (
            <div className="ops-stack">
              <ActivityFeed environment={worldEnv} revision={revision} />
              {can(role, "audit") && <AuditLog connected={connected} />}
            </div>
          )}

          {/* 4. MODERATION (BANS + REPORTS) */}
          {page === "moderation" && (
            <div className="ops-stack">
              <SanctionsCenter
                environment={worldEnv}
                role={role}
                revision={revision}
                onOpenPlayer={(ref, ak, nm) => openModal(ref, ak, nm)}
              />
              <ReportDesk connected={connected} mutate={can(role, "moderate")} revision={revision} />
            </div>
          )}

          {page === "orders" && (
            <ShopOrders environment={worldEnv} revision={revision} onOpenPlayer={(ref, ak, nm) => openModal(ref, ak, nm)} />
          )}

          {page === "founders" && (
            <FoundersCenter environment={worldEnv} revision={revision} onOpenPlayer={(ref, ak, nm) => openModal(ref, ak, nm)} />
          )}

          {/* 5. ACCOUNTS & RECOVERY */}
          {page === "accounts" && (
            <div className="ops-stack">
              <AccountsHealth
                environment={worldEnv}
                role={role}
                revision={revision}
                onOpenPlayer={(ref, ak, nm) => openModal(ref, ak, nm)}
              />
              {can(role, "economy") && <BackupReadiness connected={connected} revision={revision} />}
            </div>
          )}

          {/* 6. ECONOMY & CATALOG */}
          {page === "economy" && (
            <div className="ops-stack">
              <div className="metrics-grid two">
                {(effectiveData.currencies ?? [{ id: "zeny", label: "Saldo legado", total: effectiveData.zeny }]).map(c => (
                  <Metric key={c.id} label={c.label} value={n(c.total)} icon={Coins} caption={c.id === "arcana" ? "Premium / cosméticos" : "Moeda de jogo"} />
                ))}
              </div>
              <Insights view="economy" connected={connected} revision={revision} />
              {can(role, "economy") && <Reconciliation connected={connected} revision={revision} />}
              <CatalogPanel connected={connected} revision={revision} />
            </div>
          )}

          {/* 7. WORLD, ANNOUNCEMENTS & INVITES */}
          {page === "world" && (
            <div className="ops-stack">
              <div className="realm-grid">
                {[
                  ["Academia de Aurelion", "Área compartilhada", "Academia"],
                  ["Campos de Aurelion", "Área compartilhada", "Campos de Aurelion"],
                  ["Câmara dos Espíritos", "Instância individual", "Câmara dos Espíritos"],
                ].map(([rTitle, sub, region]) => (
                  <Card className="panel realm-card" key={rTitle}>
                    <Globe2 size={25} />
                    <h2>{rTitle}</h2>
                    <p>{sub}</p>
                    <b>{effectiveData.players.filter(p => p.region === region && p.status === "online").length} online</b>
                    <Badge variant="outline">Região ativa</Badge>
                  </Card>
                ))}
              </div>
              {can(role, "announce") && (
                <div className="lc-stack">
                  <AnnouncementPlanner connected={connected} revision={revision} />
                  {connected && <AnnouncementForm onChange={refresh} />}
                </div>
              )}
            </div>
          )}

          {/* 8. CLOUDFLARE & SERVER HEALTH */}
          {page === "cloudflare" && (
            <div className="ops-stack">
              <CloudflarePanel revision={revision} />
              <ServerHealth connected={connected} revision={revision} />
              {can(role, "ops") && <LiveOps view="sessions" connected={connected} />}
              {can(role, "analytics") && <Insights view="analytics" connected={connected} revision={revision} />}
              {can(role, "analytics") && <Insights view="alerts" connected={connected} revision={revision} />}
            </div>
          )}

          {/* 9. SECURITY & ACCESS */}
          {page === "security" && (
            <div className="lc-stack">
              <AccessCard role={role} />
              <Card className="panel infra-card">
                <div className="panel-head">
                  <div><h2>Controle de acesso & integrações</h2><p>Identidade administrativa separada do jogo + Cloudflare API</p></div>
                  <ShieldCheck />
                </div>
                <div className="drawer-details">
                  <div><span>Autenticação</span><strong>{staging ? "Better Auth · conta local" : "Google OIDC / Cloudflare Access"}</strong></div>
                  <div><span>Autorização</span><strong>E-mail verificado, allowlist e papel explícito no servidor</strong></div>
                  <div><span>Cloudflare API</span><strong>{cfSummary?.data?.configured ? `Conectada (${cfSummary.data.accountIdMasked})` : "Aguardando CLOUDFLARE_API_TOKEN + CLOUDFLARE_ACCOUNT_ID"}</strong></div>
                  <div><span>Estúdio GM</span><strong>{role === "owner" ? "Habilitado (somente responsável · auditado)" : "Somente leitura / moderação"}</strong></div>
                </div>
                <div className="safe-note">
                  <CircleHelp size={18} /> Todas as operações administrativas, entregas GM, banimentos e recuperações de conta exigem justificativa, ID idempotente e ficam gravadas permanentemente na auditoria e na linha do tempo do jogador.
                </div>
              </Card>
            </div>
          )}

          <footer className="footer">
            <span>ARCANA CONTROL <b>·</b> V2</span>
            <span>Atualizado: {new Date(effectiveData.updatedAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</span>
          </footer>
        </div>
      </main>

      {modalPlayer && role && !demo && (
        <GmPlayerModal
          playerRef={modalPlayer.ref}
          accountKey={modalPlayer.accountKey}
          initialName={modalPlayer.name}
          environment={worldEnv}
          role={role}
          onClose={() => setModalPlayer(null)}
          onMutated={refresh}
        />
      )}
    </div>
  );
}
