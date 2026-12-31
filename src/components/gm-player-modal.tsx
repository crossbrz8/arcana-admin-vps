"use client";
import { FounderControl, founderLabel } from "./founders-center";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity, Ban, Backpack, Coins, Compass, Crown, Flame, Gift, HeartPulse,
  KeyRound, LogOut, MessageSquareOff, PackagePlus, RotateCcw, Search, ShieldCheck,
  Sparkles, Swords, Trash2, Undo2, UserCog, Wrench, X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useResource, when } from "./ops-resource";
import { AccountLedger } from "./account-ledger";
import { ACTIVITY_LABELS } from "./activity-feed";
import { PlayerHistory } from "./player-history";
import { PlayableCommandForm } from "./playable-command-form";
import type { PlayableCapabilities } from "./playable-controls";
import type { Detail } from "./control-forms";
import type { Role } from "@/lib/roles";
import type { WorldEnv } from "@/lib/world-proxy";

type GmCatalog = {
  items: { id: string; label: string; kind: string; rarity: string; level: number | null; spirit: string | null; slot: string | null; bound: boolean; sockets: number; price: number | null }[];
  mounts: { id: string; species: string; label: string; rarity: string; element: string; fly: boolean; swim: boolean }[];
  mountSkins: { id: string; skinId: string; label: string; rarity: string; element: string }[];
  mountGear: { id: string; gearId: string; label: string; slot: string; rarity: string }[];
  visuals: { id: string; visualId: string; label: string; category: string; slot: string; rarity: string; element: string; price: number }[];
  cosmetics: { id: string; kind: string; label: string; rarity: string; currency: string | null; price: number }[];
  spirits: { id: string; element: string; label: string; classes: { id: string; tier: number; level: number; label: string; weapon: string | null; outfit: string | null }[] }[];
  spells: { id: string; label: string; school: string | null; spirit: string | null; level: number; tier: number }[];
  runes: string[];
  slots: string[];
  stats: string[];
  rarities: string[];
  elements: string[];
  maps: { id: string; label: string; spawn: { x: number; z: number } }[];
  quests: { id: string; label: string; type: string; level?: number; maxStage?: number }[];
  dungeons: { id: string; label: string; minLevel: number; cooldown: number }[];
  bundles: { id: string; label: string; description: string }[];
};

type TimelineResponse = {
  accountKey: string;
  entries: { id: number; time: string; category: string; code: string; severity: string; summary: string; details: Record<string, unknown> }[];
  total: number;
  offset: number;
  hasMore: boolean;
  checkpoints: string[];
  activeSessions: number;
  retentionDays: number;
};

const ENV_BADGE: Record<WorldEnv, string> = {
  staging: "HOMOLOGAÇÃO · TESTE JOGÁVEL",
  production: "OFICIAL · PRODUÇÃO REAL",
  qa: "QA ADMINISTRATIVO",
};

const KIND_LABELS: Record<string, string> = {
  all: "Todos",
  weapon: "Armas",
  armor: "Armaduras",
  offhand: "Mão Secundária",
  mantle: "Capas",
  shoes: "Botas",
  accessory: "Acessórios",
  headTop: "Elmos (Topo)",
  headMid: "Elmos (Meio)",
  headLow: "Elmos (Baixo)",
  consumable: "Consumíveis",
  material: "Materiais",
  seal: "Selos",
  primer: "Grimórios",
};

const RARITY_COLORS: Record<string, string> = {
  common: "#c9d2ea",
  uncommon: "#7fe08a",
  rare: "#5fb4ff",
  epic: "#c48bff",
  legendary: "#ffb03a",
  ancestral: "#ff6a5a",
  mythic: "#ff6fae",
};

const STAT_LABELS: Record<string, string> = {
  power: "Poder (ATK/MATK)",
  ether: "Éter (SP/MDEF)",
  vigor: "Vigor (HP/DEF)",
  flow: "Fluxo (Cast/ASPD)",
  attune: "Sintonia (Elem.)",
  omen: "Presságio (Crít.)",
};

const CHECKPOINT_LABELS: Record<string, string> = {
  legacy_saves: "Save legado (v1)",
  pre_runar: "Backup pré-RUNAR",
  pre_weapon_skills_v1: "Backup pré-revisão de skills",
  admin_recovery_snapshots: "Snapshot pré-recuperação",
};

export function GmPlayerModal({
  playerRef,
  accountKey,
  initialName,
  environment,
  role,
  onClose,
  onMutated,
}: {
  playerRef: string;
  accountKey: string;
  initialName: string;
  environment: WorldEnv;
  role: Role;
  onClose: () => void;
  onMutated: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const isOwner = role === "owner";
  const isMod = isOwner || role === "moderator";
  const isProd = environment === "production";

  const [tab, setTab] = useState<"gm" | "overview" | "inventory" | "timeline" | "recovery">(isOwner ? "gm" : "overview");
  const [gmSub, setGmSub] = useState<"items" | "currency" | "mounts" | "visuals" | "hero" | "forge" | "kits">("items");
  const [rev, setRev] = useState(0);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [reason, setReason] = useState("Operação administrativa GM");

  // Search/filter state for GM Studio
  const [itemSearch, setItemSearch] = useState("");
  const [itemKind, setItemKind] = useState("all");
  const [itemQty, setItemQty] = useState("1");
  const [visualSearch, setVisualSearch] = useState("");
  const [visualCat, setVisualCat] = useState("all");
  const [mountSearch, setMountSearch] = useState("");
  const [mountTab, setMountTab] = useState<"species" | "skins" | "gear">("species");

  // Currency form
  const [runarVal, setRunarVal] = useState("10000");
  const [arcanaVal, setArcanaVal] = useState("1000");

  // Hero progression form
  const [targetSpirit, setTargetSpirit] = useState("");
  const [heroLevel, setHeroLevel] = useState("100");
  const [heroClassSpirit, setHeroClassSpirit] = useState("ignis");
  const [heroClassTier, setHeroClassTier] = useState("0");
  const [heroSwitchActive, setHeroSwitchActive] = useState(true);
  const [statEdits, setStatEdits] = useState<Record<string, string>>({
    power: "50", ether: "50", vigor: "50", flow: "50", attune: "50", omen: "50",
  });
  const [statPointsVal, setStatPointsVal] = useState("");
  const [schoolLevel, setSchoolLevel] = useState("10");
  const [warpMap, setWarpMap] = useState("academy");

  // Forge form
  const [forgeGear, setForgeGear] = useState("");
  const [forgeRefine, setForgeRefine] = useState("10");
  const [forgeEnchant, setForgeEnchant] = useState("fire");
  const [forgeRarity, setForgeRarity] = useState("ancestral");

  // Quests/Dungeons
  const [questId, setQuestId] = useState("main");
  const [dungeonId, setDungeonId] = useState("all");

  // Timeline filters
  const [tlCategory, setTlCategory] = useState("");
  const [tlOffset, setTlOffset] = useState(0);

  // Recovery
  const [resetSaveName, setResetSaveName] = useState(initialName !== "Sem personagem" ? initialName : "Aventureiro");

  useEffect(() => {
    const el = dialogRef.current;
    if (el && !el.open) el.showModal();
  }, []);

  const detailRes = useResource<Detail>(
    `/api/admin/world?environment=${environment}&op=player&ref=${encodeURIComponent(playerRef)}`,
    rev
  );
  const detail = detailRes?.data;

  const gmCatRes = useResource<GmCatalog>(
    isOwner ? `/api/admin/world?environment=${environment}&op=gm-catalog` : null,
    0
  );
  const gmCat = gmCatRes?.data;

  const capRes = useResource<PlayableCapabilities>(
    environment !== "qa" ? `/api/admin/playable-control?op=capabilities&environment=${environment}` : null,
    rev
  );
  const playableCap = capRes?.data;

  const tlRes = useResource<TimelineResponse>(
    `/api/admin/world?environment=${environment}&op=player-activity&ref=${encodeURIComponent(playerRef)}&offset=${tlOffset}${tlCategory ? `&category=${tlCategory}` : ""}`,
    rev
  );
  const timeline = tlRes?.data;

  const ownedCollection = useMemo(() => new Set(Object.keys(detail?.collection ?? {})), [detail?.collection]);

  const filteredItems = useMemo(() => {
    if (!gmCat) return [];
    const q = itemSearch.trim().toLowerCase();
    return gmCat.items.filter(it => {
      if (itemKind !== "all" && it.kind !== itemKind) return false;
      if (!q) return true;
      return it.id.toLowerCase().includes(q) || it.label.toLowerCase().includes(q) || it.kind.toLowerCase().includes(q);
    });
  }, [gmCat, itemSearch, itemKind]);

  const filteredVisuals = useMemo(() => {
    if (!gmCat) return [];
    const q = visualSearch.trim().toLowerCase();
    const combined = [
      ...gmCat.visuals.map(v => ({ id: v.id, label: v.label, cat: v.category, rarity: v.rarity, extra: v.slot })),
      ...gmCat.cosmetics.map(c => ({ id: c.id, label: c.label, cat: c.kind, rarity: c.rarity, extra: c.currency ? `${c.price} ${c.currency.toUpperCase()}` : "Conquista" })),
    ];
    return combined.filter(v => {
      if (visualCat !== "all" && v.cat !== visualCat) return false;
      if (!q) return true;
      return v.id.toLowerCase().includes(q) || v.label.toLowerCase().includes(q) || v.cat.toLowerCase().includes(q);
    });
  }, [gmCat, visualSearch, visualCat]);

  const filteredMounts = useMemo(() => {
    if (!gmCat) return [];
    const q = mountSearch.trim().toLowerCase();
    if (mountTab === "species") {
      return gmCat.mounts.filter(m => !q || m.label.toLowerCase().includes(q) || m.species.toLowerCase().includes(q));
    }
    if (mountTab === "skins") {
      return gmCat.mountSkins.filter(m => !q || m.label.toLowerCase().includes(q) || m.skinId.toLowerCase().includes(q));
    }
    return gmCat.mountGear.filter(m => !q || m.label.toLowerCase().includes(q) || m.gearId.toLowerCase().includes(q));
  }, [gmCat, mountSearch, mountTab]);

  async function exec(payload: Record<string, unknown>, customConfirm?: string) {
    if (busy) return;
    const trimmedReason = reason.trim();
    if (trimmedReason.length < 6) {
      setFeedback({ ok: false, text: "Preencha uma justificativa de auditoria com pelo menos 6 caracteres." });
      return;
    }
    if (isProd) {
      const check = window.prompt(
        `SERVIDOR OFICIAL · Confirmação obrigatória${customConfirm ? ` (${customConfirm})` : ""}:\nDigite exatamente: OFICIAL ${detail?.accountKey || accountKey}`
      );
      if (check !== `OFICIAL ${detail?.accountKey || accountKey}`) return;
    } else if (customConfirm && !window.confirm(customConfirm)) {
      return;
    }

    setBusy(true);
    setFeedback(null);
    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (isProd) {
        headers["X-Arcana-Confirm-Environment"] = "production";
        headers["X-Arcana-Confirm-Target"] = playerRef;
      }
      const res = await fetch(`/api/admin/world?environment=${environment}`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          requestId: crypto.randomUUID(),
          ref: playerRef,
          reason: trimmedReason,
          ...payload,
        }),
      });
      const out = await res.json();
      if (!res.ok || out.ok === false) {
        throw new Error(out.error || "Operação recusada pelo servidor.");
      }
      const suffix =
        out.after !== undefined ? ` · agora: ${typeof out.after === "number" ? out.after.toLocaleString("pt-BR") : JSON.stringify(out.after)}` :
        out.grantedCount !== undefined ? ` · ${out.grantedCount} item(ns) entregues` :
        out.classId ? ` · classe: ${out.classId} (Nv. ${out.level})` :
        out.to ? ` · destino: ${out.to}` : "";
      setFeedback({ ok: true, text: `✓ Aplicado (${String(payload.action)})${suffix}` });
      setRev(v => v + 1);
      onMutated();
    } catch (e) {
      setFeedback({ ok: false, text: e instanceof Error ? e.message : "Erro de comunicação com o servidor." });
    } finally {
      setBusy(false);
    }
  }

  const displayName = detail?.name || initialName || "Sem personagem";
  const activeSpirit = detail?.characters?.find(c => c.active)?.spirit || detail?.spirit || "";
  const effectiveSpirit = targetSpirit || activeSpirit || undefined;
  const gearItems = useMemo(() => gmCat?.items.filter(i => i.slot && i.kind !== "seal") ?? [], [gmCat]);
  const selectedClassLine = gmCat?.spirits.find(s => s.id === heroClassSpirit);

  return (
    <dialog
      ref={dialogRef}
      className="gm-modal"
      aria-labelledby="gm-modal-title"
      onCancel={e => { e.preventDefault(); dialogRef.current?.close(); }}
      onClose={onClose}
      onClick={e => { if (e.target === e.currentTarget) dialogRef.current?.close(); }}
    >
      <div className="gm-modal-shell">
        <header className="gm-modal-head">
          <div className="gm-modal-identity">
            <span className="player-avatar large">{displayName.slice(0, 2).toUpperCase()}</span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline" className={isProd ? "lc-status critical" : "environment-badge"}>
                  {ENV_BADGE[environment]}
                </Badge>
                {detail && (
                  <Badge variant="outline" className={detail.status === "online" ? "status-online" : "status-offline"}>
                    {detail.status === "online" ? "Online" : detail.status === "reconnecting" ? "Reconectando" : "Offline"}
                  </Badge>
                )}
                {detail?.suspended && (
                  <Badge variant="outline" className="lc-status critical">
                    {detail.suspension?.permanent ? "BANIDO PERMANENTE" : "SUSPENSO"}
                  </Badge>
                )}
                {detail?.founder && <Badge variant="outline" className="lc-status">{founderLabel(detail.founder)}</Badge>}
                {detail?.streamer && <Badge variant="outline" className="lc-status">STREAMER</Badge>}
                {detail?.gm && <Badge variant="outline" className="lc-status warning">GM</Badge>}
                {detail?.mutedUntil && (
                  <Badge variant="outline" className="lc-status warning">SILENCIADO</Badge>
                )}
              </div>
              <h2 id="gm-modal-title">{displayName}</h2>
              <p>
                Conta <code>{detail?.accountKey || accountKey}</code>
                {detail?.spirit ? ` · ${detail.spirit} · Nível ${detail.level}` : ""}
                {detail?.region ? ` · ${detail.region}` : ""}
                {detail?.balances ? ` · RUNAR: ${(detail.balances.runar ?? 0).toLocaleString("pt-BR")} · ARCANA: ${(detail.balances.arcana ?? 0).toLocaleString("pt-BR")}` : ""}
              </p>
            </div>
          </div>
          <Button variant="ghost" size="icon" aria-label="Fechar painel do jogador" onClick={() => dialogRef.current?.close()}>
            <X size={20} />
          </Button>
        </header>

        {/* Quick Action Bar */}
        {isMod && detail && (
          <div className="gm-quickbar">
            {isOwner && gmCat && detail.saveStatus === "ready" && (
              <Button size="sm" variant="outline" disabled={busy} onClick={() => exec({ action: "heal_player", ...(effectiveSpirit ? { spirit: effectiveSpirit } : {}) })}>
                <HeartPulse size={14} /> Curar / Reviver
              </Button>
            )}
            {isOwner && typeof detail.gm === "boolean" && (
              <Button size="sm" variant="outline" disabled={busy} onClick={() => exec({ action: detail.gm ? "remove_gm" : "make_gm" }, detail.gm ? `Tirar o cargo de GM de ${displayName}?` : `Tornar ${displayName} GM? A conta recebe todos os comandos de controle do jogo.`)}>
                {detail.gm ? "Tirar cargo de GM" : "Tornar GM"}
              </Button>
            )}
            {isOwner && typeof detail.streamer === "boolean" && (
              <Button size="sm" variant="outline" disabled={busy} onClick={() => exec({ action: detail.streamer ? "remove_streamer" : "make_streamer" }, detail.streamer ? `Tirar o selo de streamer de ${displayName}?` : `Dar o selo de streamer verificado a ${displayName}?`)}>
                {detail.streamer ? "Tirar selo de streamer" : "Verificar streamer"}
              </Button>
            )}
            {isOwner && detail.founder !== undefined && (
              <FounderControl key={`${detail.founder?.tier}-${detail.founder?.kind}`} founder={detail.founder} busy={busy} name={displayName} onSend={exec} />
            )}
            <Button size="sm" variant="outline" disabled={busy} onClick={() => exec({ action: "kick" }, `Desconectar ${displayName} agora?`)}>
              <LogOut size={14} /> Kick
            </Button>
            {gmCat && (detail.mutedUntil ? (
              <Button size="sm" variant="outline" disabled={busy} onClick={() => exec({ action: "unmute_player" })}>
                <Undo2 size={14} /> Desmutar chat
              </Button>
            ) : (
              <Button
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() => {
                  const h = Number(window.prompt("Silenciar chat por quantas horas? (1-720)", "24"));
                  if (Number.isInteger(h) && h >= 1 && h <= 720) void exec({ action: "mute_player", hours: h });
                }}
              >
                <MessageSquareOff size={14} /> Mutar chat
              </Button>
            ))}
            {detail.suspended ? (
              (!detail.suspension?.permanent || isOwner) && (
                <Button size="sm" variant="default" disabled={busy} onClick={() => exec({ action: "unsuspend" }, `Remover banimento/suspensão de ${displayName}?`)}>
                  <Undo2 size={14} /> Remover Ban / Suspensão
                </Button>
              )
            ) : (
              <>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy}
                  onClick={() => {
                    const h = Number(window.prompt("Suspender conta por quantas horas? (1-168)", "24"));
                    if (Number.isInteger(h) && h >= 1 && h <= 168) void exec({ action: "suspend", hours: h });
                  }}
                >
                  <ShieldCheck size={14} /> Suspender
                </Button>
                {isOwner && (
                  <Button
                    size="sm"
                    variant="destructive"
                    disabled={busy}
                    onClick={() => exec({ action: "ban_permanent" }, `BANIR PERMANENTEMENTE ${displayName} (${detail.accountKey})?`)}
                  >
                    <Ban size={14} /> Banir Permanente
                  </Button>
                )}
              </>
            )}
            {isOwner && gmCat && (
              <Button size="sm" variant="ghost" disabled={busy} onClick={() => exec({ action: "revoke_sessions" }, "Revogar todas as sessões e derrubar conexões desta conta?")}>
                <KeyRound size={14} /> Revogar Sessões
              </Button>
            )}
          </div>
        )}

        {/* Audit Reason & Feedback */}
        <div className="gm-audit-strip">
          <label className="gm-reason-field">
            <span>Motivo de auditoria (obrigatório em toda ação)</span>
            <Input value={reason} maxLength={200} onChange={e => setReason(e.target.value)} placeholder="Descreva o motivo para o log de auditoria..." />
          </label>
          {feedback && (
            <div role="status" className={feedback.ok ? "gm-toast ok" : "gm-toast err"}>
              {feedback.text}
            </div>
          )}
        </div>

        {/* Main Modal Tabs */}
        <div className="gm-tabs" role="tablist">
          {isOwner && (
            <button role="tab" aria-selected={tab === "gm"} className={tab === "gm" ? "active" : ""} onClick={() => setTab("gm")}>
              <Sparkles size={15} /> Estúdio GM (Dar Tudo)
            </button>
          )}
          <button role="tab" aria-selected={tab === "overview"} className={tab === "overview" ? "active" : ""} onClick={() => setTab("overview")}>
            <UserCog size={15} /> Visão Geral & Elenco
          </button>
          <button role="tab" aria-selected={tab === "inventory"} className={tab === "inventory" ? "active" : ""} onClick={() => setTab("inventory")}>
            <Backpack size={15} /> Inventário & Coleção
          </button>
          <button role="tab" aria-selected={tab === "timeline"} className={tab === "timeline" ? "active" : ""} onClick={() => setTab("timeline")}>
            <Activity size={15} /> Tudo que Fez ({timeline?.total ?? "…"})
          </button>
          <button role="tab" aria-selected={tab === "recovery"} className={tab === "recovery" ? "active" : ""} onClick={() => setTab("recovery")}>
            <Wrench size={15} /> Conta & Recuperação
          </button>
        </div>

        {/* Body */}
        <div className="gm-modal-body">
          {!detail ? (
            <div className="empty-state">{detailRes?.error || "Carregando perfil completo do jogador…"}</div>
          ) : tab === "gm" && isOwner ? (
            detail.saveStatus !== "ready" ? (
              <div className="empty-state">
                Esta conta está com estado <b>{detail.saveStatus}</b>. Use a aba <b>Conta & Recuperação</b> para restaurar ou recriar o save antes de dar itens.
              </div>
            ) : (
              <div className="gm-studio-layout">
                <div className="gm-subnav">
                  {([
                    ["items", "Itens & Armas", Swords],
                    ["currency", "Moedas (RUNAR/ARCANA)", Coins],
                    ["mounts", "Montarias & Skins", Crown],
                    ["visuals", "Visuais & Cosméticos", Sparkles],
                    ["hero", "Nível, Classe, Stats & Mapa", Compass],
                    ["forge", "Forja, Selos & Runas", Flame],
                    ["kits", "Missões, Dungeons & Kits", Gift],
                  ] as const).map(([id, label, Icon]) => (
                    <button key={id} className={gmSub === id ? "active" : ""} onClick={() => setGmSub(id)}>
                      <Icon size={15} /> {label}
                    </button>
                  ))}
                </div>

                <div className="gm-studio-content">
                  {gmSub === "currency" ? (
                    <div className="studio-two">
                      <div className="gm-card">
                        <h3>RUNAR (Moeda de Jogo)</h3>
                        <p className="live-balance">Saldo atual: <b>{(detail.balances?.runar ?? 0).toLocaleString("pt-BR")} RUNAR</b></p>
                        <label>Quantidade<Input type="number" value={runarVal} onChange={e => setRunarVal(e.target.value)} /></label>
                        <div className="flex flex-wrap gap-2 mt-2">
                          <Button size="sm" disabled={busy} onClick={() => exec({ action: "adjust_runar", amount: Math.abs(Math.floor(Number(runarVal) || 0)) })}>+ Adicionar</Button>
                          <Button size="sm" variant="outline" disabled={busy} onClick={() => exec({ action: "adjust_runar", amount: -Math.abs(Math.floor(Number(runarVal) || 0)) })}>− Retirar</Button>
                          {gmCat && <Button size="sm" variant="outline" disabled={busy} onClick={() => exec({ action: "set_currency", currency: "runar", amount: Math.max(0, Math.floor(Number(runarVal) || 0)) })}>Definir Exato</Button>}
                        </div>
                        <div className="flex flex-wrap gap-1 mt-3">
                          {[1000, 10000, 100000, 1000000, 10000000].map(v => (
                            <Button key={v} size="sm" variant="ghost" disabled={busy} onClick={() => exec({ action: "adjust_runar", amount: v })}>
                              +{v.toLocaleString("pt-BR")}
                            </Button>
                          ))}
                        </div>
                      </div>

                      <div className="gm-card">
                        <h3>ARCANA (Moeda Premium)</h3>
                        <p className="live-balance">Saldo atual: <b>{(detail.balances?.arcana ?? 0).toLocaleString("pt-BR")} ARCANA</b></p>
                        <label>Quantidade<Input type="number" value={arcanaVal} onChange={e => setArcanaVal(e.target.value)} /></label>
                        <div className="flex flex-wrap gap-2 mt-2">
                          <Button size="sm" disabled={busy} onClick={() => exec({ action: "adjust_arcana", amount: Math.abs(Math.floor(Number(arcanaVal) || 0)) })}>+ Adicionar</Button>
                          <Button size="sm" variant="outline" disabled={busy} onClick={() => exec({ action: "adjust_arcana", amount: -Math.abs(Math.floor(Number(arcanaVal) || 0)) })}>− Retirar</Button>
                          {gmCat && <Button size="sm" variant="outline" disabled={busy} onClick={() => exec({ action: "set_currency", currency: "arcana", amount: Math.max(0, Math.floor(Number(arcanaVal) || 0)) })}>Definir Exato</Button>}
                        </div>
                        <div className="flex flex-wrap gap-1 mt-3">
                          {[500, 1000, 5000, 50000, 1000000].map(v => (
                            <Button key={v} size="sm" variant="ghost" disabled={busy} onClick={() => exec({ action: "adjust_arcana", amount: v })}>
                              +{v.toLocaleString("pt-BR")}
                            </Button>
                          ))}
                        </div>
                      </div>
                    </div>
                  ) : !gmCat ? (
                    <div className="lc-stack">
                      <div className="preview-notice">
                        <ShieldCheck size={16} />
                        <span>
                          <b>Modo de compatibilidade ativo:</b> o servidor de jogo ainda está rodando a versão anterior enquanto o novo backend GM (<code>fbf88ac</code>) é publicado. <b>RUNAR, ARCANA, itens do catálogo, selos, runas, denúncias e banimentos</b> funcionam normalmente abaixo!
                        </span>
                      </div>
                      {playableCap ? (
                        <PlayableCommandForm
                          accountRef={playerRef}
                          detail={detail}
                          config={playableCap}
                          revision={rev}
                          onChange={() => { setRev(v => v + 1); onMutated(); }}
                        />
                      ) : (
                        <div className="empty-state">{capRes?.error || gmCatRes?.error || "Carregando controles do servidor…"}</div>
                      )}
                    </div>
                  ) : gmSub === "items" ? (
                    <div className="lc-stack">
                      <div className="gm-toolbar">
                        <div className="search-input">
                          <Search size={15} />
                          <Input value={itemSearch} onChange={e => setItemSearch(e.target.value)} placeholder="Buscar qualquer arma, armadura, poção, selo, material..." />
                        </div>
                        <select value={itemKind} onChange={e => setItemKind(e.target.value)}>
                          {Object.entries(KIND_LABELS).map(([k, v]) => (
                            <option key={k} value={k}>{v}</option>
                          ))}
                        </select>
                        <label className="gm-inline-qty">
                          Qtd
                          <Input type="number" min={1} max={9999} value={itemQty} onChange={e => setItemQty(e.target.value)} />
                        </label>
                      </div>
                      <p className="lc-muted">{filteredItems.length} itens encontrados no jogo (mostrando até 80). Qualquer item pode ser dado na mochila, armazém ou equipado direto.</p>
                      <div className="table-scroll">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Item</TableHead>
                              <TableHead>Tipo / Raridade</TableHead>
                              <TableHead>Possui</TableHead>
                              <TableHead className="text-right">Ações</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {filteredItems.slice(0, 80).map(it => {
                              const owned = (detail.inventory?.[it.id] || 0) + (detail.storage?.[it.id] || 0);
                              const qty = Math.max(1, Math.min(9999, Math.floor(Number(itemQty) || 1)));
                              return (
                                <TableRow key={it.id}>
                                  <TableCell>
                                    <b style={{ color: RARITY_COLORS[it.rarity] || "#e8e9ee" }}>{it.label}</b>
                                    <small className="cell-sub">
                                      <code>{it.id}</code>
                                      {it.level ? ` · Nv.${it.level}` : ""}
                                      {it.spirit ? ` · ${it.spirit}` : ""}
                                      {it.bound ? " · Vinculado" : ""}
                                    </small>
                                  </TableCell>
                                  <TableCell>
                                    <Badge variant="outline">{KIND_LABELS[it.kind] || it.kind}</Badge>
                                    <small className="cell-sub">{it.rarity}</small>
                                  </TableCell>
                                  <TableCell className="tabular-nums">{owned > 0 ? `×${owned}` : "—"}</TableCell>
                                  <TableCell className="text-right">
                                    <div className="flex flex-wrap justify-end gap-1">
                                      <Button size="sm" variant="default" disabled={busy} onClick={() => exec({ action: "grant_any_item", item: it.id, amount: qty, target: "inventory" })}>
                                        <PackagePlus size={13} /> Dar ×{qty}
                                      </Button>
                                      <Button size="sm" variant="outline" disabled={busy} onClick={() => exec({ action: "grant_any_item", item: it.id, amount: qty, target: "storage" })}>
                                        Armazém
                                      </Button>
                                      {it.slot && it.kind !== "seal" && (
                                        <Button size="sm" variant="outline" disabled={busy} onClick={() => exec({ action: "equip_item", item: it.id, ...(effectiveSpirit ? { spirit: effectiveSpirit } : {}) })}>
                                          Equipar
                                        </Button>
                                      )}
                                      {owned > 0 && (
                                        <Button size="sm" variant="ghost" disabled={busy} onClick={() => exec({ action: "remove_item", item: it.id, amount: qty, target: (detail.inventory?.[it.id] || 0) > 0 ? "inventory" : "storage" })}>
                                          <Trash2 size={13} />
                                        </Button>
                                      )}
                                    </div>
                                  </TableCell>
                                </TableRow>
                              );
                            })}
                          </TableBody>
                        </Table>
                      </div>
                    </div>
                  ) : gmSub === "mounts" ? (
                    <div className="lc-stack">
                      <div className="gm-toolbar">
                        <div className="filters">
                          <button className={mountTab === "species" ? "selected" : ""} onClick={() => setMountTab("species")}>Espécies ({gmCat.mounts.length})</button>
                          <button className={mountTab === "skins" ? "selected" : ""} onClick={() => setMountTab("skins")}>Skins ({gmCat.mountSkins.length})</button>
                          <button className={mountTab === "gear" ? "selected" : ""} onClick={() => setMountTab("gear")}>Acessórios ({gmCat.mountGear.length})</button>
                        </div>
                        <div className="search-input">
                          <Search size={15} />
                          <Input value={mountSearch} onChange={e => setMountSearch(e.target.value)} placeholder="Buscar montaria, skin ou sela..." />
                        </div>
                      </div>
                      <div className="gm-grid-list">
                        {filteredMounts.map(m => {
                          const owned = ownedCollection.has(m.id);
                          const species = "species" in m ? m.species : null;
                          return (
                            <div className="gm-item-tile" key={m.id}>
                              <div>
                                <b style={{ color: RARITY_COLORS[m.rarity] || "#e8e9ee" }}>{m.label}</b>
                                <small>{m.id} · {m.rarity}</small>
                              </div>
                              <div className="flex flex-wrap items-center gap-1">
                                {owned && <Badge variant="outline" className="status-online">Possui</Badge>}
                                {!owned && (
                                  <Button size="sm" disabled={busy} onClick={() => exec({ action: "grant_cosmetic", productId: m.id })}>
                                    Liberar
                                  </Button>
                                )}
                                {species && [1, 2, 3].map(lv => (
                                  <Button key={lv} size="sm" variant="outline" disabled={busy} onClick={() => exec({ action: "set_mount_mastery", species, level: lv })}>
                                    M{lv}
                                  </Button>
                                ))}
                                {owned && (
                                  <Button size="sm" variant="ghost" disabled={busy} onClick={() => exec({ action: "revoke_cosmetic", productId: m.id })}>
                                    <Trash2 size={13} />
                                  </Button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ) : gmSub === "visuals" ? (
                    <div className="lc-stack">
                      <div className="gm-toolbar">
                        <div className="search-input">
                          <Search size={15} />
                          <Input value={visualSearch} onChange={e => setVisualSearch(e.target.value)} placeholder="Buscar visual, asa, aura, traje, dança, trono, balão..." />
                        </div>
                        <select value={visualCat} onChange={e => setVisualCat(e.target.value)}>
                          <option value="all">Todas categorias</option>
                          {["outfit", "wings", "aura", "headgear", "sword", "arms", "shield", "cape", "shoulders", "face", "body", "legs", "hands", "feet", "back", "balloon", "emblem", "effect", "costume", "trail", "dance", "prop", "entrance", "pack"].map(c => (
                            <option key={c} value={c}>{c}</option>
                          ))}
                        </select>
                      </div>
                      <p className="lc-muted">{filteredVisuals.length} cosméticos e visuais disponíveis (mostrando até 90).</p>
                      <div className="gm-grid-list">
                        {filteredVisuals.slice(0, 90).map(v => {
                          const owned = ownedCollection.has(v.id);
                          return (
                            <div className="gm-item-tile" key={v.id}>
                              <div>
                                <b style={{ color: RARITY_COLORS[v.rarity] || "#e8e9ee" }}>{v.label}</b>
                                <small>{v.cat} · {v.extra} · {v.rarity}</small>
                              </div>
                              <div className="flex items-center gap-1">
                                {owned ? (
                                  <>
                                    <Badge variant="outline" className="status-online">Possui</Badge>
                                    <Button size="sm" variant="ghost" disabled={busy} onClick={() => exec({ action: "revoke_cosmetic", productId: v.id })}>
                                      <Trash2 size={13} />
                                    </Button>
                                  </>
                                ) : (
                                  <Button size="sm" disabled={busy} onClick={() => exec({ action: "grant_cosmetic", productId: v.id })}>
                                    Liberar
                                  </Button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ) : gmSub === "hero" ? (
                    <div className="studio-two">
                      <div className="gm-card">
                        <h3>Nível, Espírito & Classe</h3>
                        <label>
                          Personagem alvo
                          <select value={targetSpirit} onChange={e => setTargetSpirit(e.target.value)}>
                            <option value="">Personagem ativo ({activeSpirit || "atual"})</option>
                            {detail.characters.map(c => (
                              <option key={c.spirit} value={c.spirit}>{c.spirit} (Nv.{c.level}{c.active ? " · ativo" : ""})</option>
                            ))}
                          </select>
                        </label>
                        <div className="flex items-end gap-2 mt-2">
                          <label className="flex-1">Definir Nível (1-100)<Input type="number" min={1} max={100} value={heroLevel} onChange={e => setHeroLevel(e.target.value)} /></label>
                          <Button disabled={busy} onClick={() => exec({ action: "set_level", level: Math.max(1, Math.min(100, Math.floor(Number(heroLevel) || 1))), ...(effectiveSpirit ? { spirit: effectiveSpirit } : {}) })}>
                            Aplicar Nível
                          </Button>
                        </div>

                        <hr className="gm-sep" />

                        <label>
                          Espírito
                          <select value={heroClassSpirit} onChange={e => { setHeroClassSpirit(e.target.value); setHeroClassTier("0"); }}>
                            {gmCat.spirits.map(s => <option key={s.id} value={s.id}>{s.label} ({s.element})</option>)}
                          </select>
                        </label>
                        <label className="mt-2">
                          Classe / Tier
                          <select value={heroClassTier} onChange={e => setHeroClassTier(e.target.value)}>
                            {(selectedClassLine?.classes ?? []).map(c => (
                              <option key={c.id} value={String(c.tier)}>Tier {c.tier} · {c.label} (Nv.{c.level}+)</option>
                            ))}
                          </select>
                        </label>
                        <label className="gm-check mt-2">
                          <input type="checkbox" checked={heroSwitchActive} onChange={e => setHeroSwitchActive(e.target.checked)} />
                          <span>Ativar este espírito imediatamente no jogador</span>
                        </label>
                        <Button className="mt-2" disabled={busy} onClick={() => exec({ action: "set_class", spirit: heroClassSpirit, tier: Number(heroClassTier), switchActive: heroSwitchActive })}>
                          Definir Espírito & Classe
                        </Button>

                        <hr className="gm-sep" />

                        <h3>Habilidades & Teleporte</h3>
                        <div className="flex flex-wrap items-end gap-2">
                          <label style={{ width: 110 }}>Domínio (1-10)<Input type="number" min={1} max={10} value={schoolLevel} onChange={e => setSchoolLevel(e.target.value)} /></label>
                          <Button size="sm" disabled={busy} onClick={() => exec({ action: "unlock_spells", mode: "spirit", schoolLevel: Number(schoolLevel) || 10, ...(effectiveSpirit ? { spirit: effectiveSpirit } : {}) })}>
                            Skills do Espírito
                          </Button>
                          <Button size="sm" variant="outline" disabled={busy} onClick={() => exec({ action: "unlock_spells", mode: "all", schoolLevel: Number(schoolLevel) || 10, ...(effectiveSpirit ? { spirit: effectiveSpirit } : {}) })}>
                            Liberar TODAS Skills
                          </Button>
                        </div>

                        <div className="flex items-end gap-2 mt-3">
                          <label className="flex-1">
                            Teleportar para Mapa
                            <select value={warpMap} onChange={e => setWarpMap(e.target.value)}>
                              {gmCat.maps.map(m => <option key={m.id} value={m.id}>{m.label} ({m.id})</option>)}
                            </select>
                          </label>
                          <Button disabled={busy} onClick={() => exec({ action: "warp_player", map: warpMap })}>
                            Teleportar
                          </Button>
                        </div>
                      </div>

                      <div className="gm-card">
                        <h3>Atributos (1 a 99)</h3>
                        <div className="studio-two">
                          {gmCat.stats.map(st => (
                            <label key={st}>
                              {STAT_LABELS[st] || st}
                              <Input
                                type="number"
                                min={1}
                                max={99}
                                value={statEdits[st] ?? "1"}
                                onChange={e => setStatEdits(prev => ({ ...prev, [st]: e.target.value }))}
                              />
                            </label>
                          ))}
                        </div>
                        <label className="mt-2">
                          Pontos livres (opcional)
                          <Input type="number" min={0} max={9999} value={statPointsVal} onChange={e => setStatPointsVal(e.target.value)} placeholder="Deixe vazio para manter" />
                        </label>
                        <div className="flex flex-wrap gap-2 mt-3">
                          <Button
                            disabled={busy}
                            onClick={() => {
                              const stats = Object.fromEntries(
                                gmCat.stats.map(k => [k, Math.max(1, Math.min(99, Math.floor(Number(statEdits[k]) || 1)))])
                              );
                              const payload: Record<string, unknown> = { action: "set_stats", stats };
                              if (effectiveSpirit) payload.spirit = effectiveSpirit;
                              if (statPointsVal.trim() !== "") payload.statPoints = Math.max(0, Math.floor(Number(statPointsVal)));
                              void exec(payload);
                            }}
                          >
                            Salvar Atributos
                          </Button>
                          <Button
                            variant="outline"
                            disabled={busy}
                            onClick={() => {
                              const maxed = Object.fromEntries(gmCat.stats.map(k => [k, 99]));
                              setStatEdits(Object.fromEntries(gmCat.stats.map(k => [k, "99"])));
                              void exec({ action: "set_stats", stats: maxed, ...(effectiveSpirit ? { spirit: effectiveSpirit } : {}) });
                            }}
                          >
                            Tudo 99 (Máx)
                          </Button>
                          <Button
                            variant="ghost"
                            disabled={busy}
                            onClick={() => exec({ action: "set_stats", reset: true, ...(effectiveSpirit ? { spirit: effectiveSpirit } : {}) })}
                          >
                            Resetar Atributos
                          </Button>
                        </div>
                      </div>
                    </div>
                  ) : gmSub === "forge" ? (
                    <div className="gm-card">
                      <h3>Editar Forja de Equipamento (Refino, Encantamento & Raridade)</h3>
                      <p className="lc-muted">A forja é compartilhada por tipo de equipamento na conta. Aplica refino +0 a +10, encantamento elemental e raridade instantaneamente.</p>
                      <div className="studio-two mt-2">
                        <label>
                          Equipamento
                          <select value={forgeGear || gearItems[0]?.id || ""} onChange={e => setForgeGear(e.target.value)}>
                            {gearItems.map(g => <option key={g.id} value={g.id}>{g.label} ({g.id})</option>)}
                          </select>
                        </label>
                        <label>
                          Refino (+0 a +10)
                          <Input type="number" min={0} max={10} value={forgeRefine} onChange={e => setForgeRefine(e.target.value)} />
                        </label>
                        <label>
                          Encantamento Elemental
                          <select value={forgeEnchant} onChange={e => setForgeEnchant(e.target.value)}>
                            <option value="">Nenhum</option>
                            {gmCat.elements.map(el => <option key={el} value={el}>{el}</option>)}
                          </select>
                        </label>
                        <label>
                          Raridade de Forja (define capacidade de runas)
                          <select value={forgeRarity} onChange={e => setForgeRarity(e.target.value)}>
                            {gmCat.rarities.map(r => <option key={r} value={r}>{r}</option>)}
                          </select>
                        </label>
                      </div>
                      <Button
                        className="mt-3"
                        disabled={busy}
                        onClick={() => {
                          const targetGear = forgeGear || gearItems[0]?.id;
                          if (!targetGear) return;
                          void exec({
                            action: "set_forge",
                            gear: targetGear,
                            refine: Math.max(0, Math.min(10, Math.floor(Number(forgeRefine) || 0))),
                            enchant: forgeEnchant ? forgeEnchant : null,
                            rarity: forgeRarity,
                          });
                        }}
                      >
                        <Flame size={15} /> Aplicar na Forja
                      </Button>
                    </div>
                  ) : (
                    <div className="lc-stack">
                      <div className="studio-two">
                        <div className="gm-card">
                          <h3>Missões</h3>
                          <label>
                            Missão
                            <select value={questId} onChange={e => setQuestId(e.target.value)}>
                              {gmCat.quests.map(q => <option key={q.id} value={q.id}>{q.label} ({q.id})</option>)}
                            </select>
                          </label>
                          <div className="flex flex-wrap gap-2 mt-2">
                            <Button size="sm" disabled={busy} onClick={() => exec({ action: "set_quest", questId, mode: "complete" })}>Concluir Missão</Button>
                            <Button size="sm" variant="outline" disabled={busy} onClick={() => exec({ action: "set_quest", questId, mode: "reset" })}>Resetar Missão</Button>
                          </div>
                        </div>
                        <div className="gm-card">
                          <h3>Dungeons (Cooldown & Limite Diário)</h3>
                          <label>
                            Dungeon
                            <select value={dungeonId} onChange={e => setDungeonId(e.target.value)}>
                              <option value="all">Todas as dungeons</option>
                              {gmCat.dungeons.map(d => <option key={d.id} value={d.id}>{d.label} ({d.id})</option>)}
                            </select>
                          </label>
                          <Button className="mt-2" size="sm" disabled={busy} onClick={() => exec({ action: "reset_dungeons", dungeonId })}>
                            Zerar Cooldowns
                          </Button>
                        </div>
                      </div>

                      <div className="gm-card">
                        <h3>Kits GM de 1 Clique (Entregar Pacotes Completos)</h3>
                        <div className="gm-grid-list mt-2">
                          {gmCat.bundles.map(b => (
                            <div className="gm-item-tile" key={b.id}>
                              <div>
                                <b>{b.label}</b>
                                <small>{b.description}</small>
                              </div>
                              <Button size="sm" disabled={busy} onClick={() => exec({ action: "grant_bundle", bundleId: b.id }, `Entregar "${b.label}" para ${displayName}?`)}>
                                <Gift size={13} /> Entregar
                              </Button>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )
          ) : tab === "overview" ? (
            <div className="lc-stack">
              <div className="ops-metrics">
                <div><small>RUNAR</small><b>{(detail.balances?.runar ?? 0).toLocaleString("pt-BR")}</b></div>
                <div><small>ARCANA</small><b>{(detail.balances?.arcana ?? 0).toLocaleString("pt-BR")}</b></div>
                <div><small>Nível ativo</small><b>{detail.level ?? "—"}</b></div>
                <div><small>Região</small><b>{detail.region || "—"}</b></div>
                <div><small>Estado do save</small><b>{detail.saveStatus || "ready"}</b></div>
                <div><small>Personagens</small><b>{detail.characters.length}</b></div>
              </div>
              <div className="studio-two">
                {detail.characters.map((c, i) => (
                  <div className="gm-card" key={c.spirit + i}>
                    <div className="flex items-center justify-between mb-2">
                      <h3 style={{ margin: 0 }}>{c.spirit} · Nível {c.level}</h3>
                      <Badge variant="outline" className={c.active ? "status-online" : ""}>{c.active ? "Ativo" : "Guardado"}</Badge>
                    </div>
                    <p className="lc-muted">Classe: <b>{c.classId || `Tier ${c.tier}`}</b> · HP: {c.hp ?? "—"} · SP: {c.sp ?? "—"} · Pontos livres: {c.statPoints ?? 0}</p>
                    <div className="drawer-details" style={{ margin: "10px 0" }}>
                      <div><span>Atributos</span><strong>{Object.entries(c.stats || {}).map(([k, v]) => `${k}:${v}`).join(" · ") || "—"}</strong></div>
                      <div><span>Equipamentos</span><strong>{Object.entries(c.equipment || {}).filter(([, v]) => v).map(([k, v]) => `${k}=${v}`).join(", ") || "Nenhum"}</strong></div>
                      <div><span>Habilidades</span><strong>{c.spells.length} aprendidas</strong></div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : tab === "inventory" ? (
            <div className="lc-stack">
              <div className="studio-two">
                <div className="gm-card">
                  <h3>Mochila ({Object.keys(detail.inventory || {}).length} tipos)</h3>
                  {Object.keys(detail.inventory || {}).length ? (
                    <div className="gm-compact-list">
                      {Object.entries(detail.inventory).map(([k, v]) => (
                        <div key={k} className="gm-compact-row">
                          <span><b>{k}</b> ×{v}</span>
                          {isOwner && (
                            <Button size="sm" variant="ghost" disabled={busy} onClick={() => exec({ action: "remove_item", item: k, amount: v, target: "inventory" })}>
                              <Trash2 size={13} />
                            </Button>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : <p className="lc-muted">Mochila vazia.</p>}
                </div>
                <div className="gm-card">
                  <h3>Armazém ({Object.keys(detail.storage || {}).length} tipos)</h3>
                  {Object.keys(detail.storage || {}).length ? (
                    <div className="gm-compact-list">
                      {Object.entries(detail.storage).map(([k, v]) => (
                        <div key={k} className="gm-compact-row">
                          <span><b>{k}</b> ×{v}</span>
                          {isOwner && (
                            <Button size="sm" variant="ghost" disabled={busy} onClick={() => exec({ action: "remove_item", item: k, amount: v, target: "storage" })}>
                              <Trash2 size={13} />
                            </Button>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : <p className="lc-muted">Armazém vazio.</p>}
                </div>
              </div>

              <div className="gm-card">
                <h3>Coleção (Montarias, Skins, Visuais, Danças & Cosméticos · {Object.keys(detail.collection || {}).length})</h3>
                {Object.keys(detail.collection || {}).length ? (
                  <div className="flex flex-wrap gap-2 mt-2">
                    {Object.keys(detail.collection || {}).map(pid => (
                      <Badge key={pid} variant="outline" className="gap-2">
                        {pid}
                        {isOwner && (
                          <button type="button" onClick={() => exec({ action: "revoke_cosmetic", productId: pid })} aria-label={`Revogar ${pid}`}>
                            ×
                          </button>
                        )}
                      </Badge>
                    ))}
                  </div>
                ) : <p className="lc-muted">Nenhum item na coleção.</p>}
              </div>

              <AccountLedger entries={detail.ledger} />
            </div>
          ) : tab === "timeline" ? (
            <div className="lc-stack">
              <div className="gm-toolbar">
                <label>
                  Filtrar por categoria
                  <select value={tlCategory} onChange={e => { setTlCategory(e.target.value); setTlOffset(0); }}>
                    <option value="">Todas as ações do jogador</option>
                    {Object.entries(ACTIVITY_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>{v}</option>
                    ))}
                  </select>
                </label>
                <Badge variant="outline">{timeline?.total ?? 0} registros · retenção {timeline?.retentionDays ?? 30}d</Badge>
              </div>
              {!timeline ? (
                <div className="lc-stack">
                  <PlayerHistory account={playerRef} revision={rev} playable={environment !== "qa"} environment={environment === "production" ? "production" : "staging"} />
                </div>
              ) : timeline.entries.length ? (
                <div className="ops-log-list">
                  {timeline.entries.map(e => (
                    <details key={e.id} className="data-detail">
                      <summary>
                        <span className={"severity " + e.severity}>{ACTIVITY_LABELS[e.category] || e.category}</span>
                        {e.summary}
                        <span>{when(e.time)}</span>
                      </summary>
                      <div className="log-detail">
                        <p>Código: <code>{e.code}</code> · {when(e.time)}</p>
                        <pre>{JSON.stringify(e.details, null, 2)}</pre>
                      </div>
                    </details>
                  ))}
                </div>
              ) : (
                <div className="empty-state">Nenhuma atividade registrada para este jogador ainda.</div>
              )}
              {timeline && timeline.total > 0 && (
                <div className="pagination">
                  <Button variant="outline" disabled={!tlOffset} onClick={() => setTlOffset(Math.max(0, tlOffset - 100))}>Anterior</Button>
                  <span>{tlOffset + 1}–{tlOffset + timeline.entries.length} / {timeline.total}</span>
                  <Button variant="outline" disabled={!timeline.hasMore} onClick={() => setTlOffset(tlOffset + 100)}>Próxima</Button>
                </div>
              )}
            </div>
          ) : (
            <div className="studio-two">
              <div className="gm-card">
                <h3>Diagnóstico & Sessões da Conta</h3>
                <div className="drawer-details" style={{ margin: "12px 0" }}>
                  <div><span>Chave da conta</span><strong><code>{detail.accountKey}</code></strong></div>
                  <div><span>Estado do save</span><strong>{detail.saveStatus || "ready"}</strong></div>
                  <div><span>Versão do save</span><strong>v{detail.savedVersion ?? 0}</strong></div>
                  <div><span>Sessões persistentes ativas</span><strong>{timeline?.activeSessions ?? "—"}</strong></div>
                  <div><span>Suspensão / Ban</span><strong>{detail.suspension ? (detail.suspension.permanent ? "Banimento permanente" : `Até ${when(detail.suspension.until)}`) : "Nenhuma"}</strong></div>
                  <div><span>Chat silenciado</span><strong>{detail.mutedUntil ? `Até ${when(detail.mutedUntil)}` : "Não"}</strong></div>
                </div>
                {isOwner && (
                  <Button variant="outline" disabled={busy} onClick={() => exec({ action: "revoke_sessions" }, "Revogar todas as sessões e desconectar esta conta?")}>
                    <KeyRound size={14} /> Revogar todas as sessões (destravar login)
                  </Button>
                )}
              </div>

              <div className="gm-card">
                <h3>Restauração de Backup & Save Corrompido</h3>
                <p className="lc-muted">Antes de qualquer restauração ou reinício, o servidor guarda automaticamente o save atual em <code>admin_recovery_snapshots</code>. O jogador precisa estar offline.</p>
                <div className="lc-stack mt-3">
                  {(timeline?.checkpoints ?? []).length ? (
                    timeline!.checkpoints.map(cp => (
                      <div key={cp} className="gm-compact-row">
                        <span><b>{CHECKPOINT_LABELS[cp] || cp}</b> <small>({cp})</small></span>
                        {isOwner && (
                          <Button size="sm" variant="outline" disabled={busy} onClick={() => exec({ action: "restore_checkpoint", checkpoint: cp }, `Restaurar save de ${displayName} a partir de ${cp}?`)}>
                            <RotateCcw size={13} /> Restaurar
                          </Button>
                        )}
                      </div>
                    ))
                  ) : (
                    <p className="lc-muted">Nenhum checkpoint automático disponível para esta conta.</p>
                  )}
                </div>

                {isOwner && (
                  <>
                    <hr className="gm-sep" />
                    <label>
                      Recriar save limpo (recuperação de conta corrompida/perdida)
                      <Input value={resetSaveName} maxLength={14} onChange={e => setResetSaveName(e.target.value)} placeholder="Nome do personagem" />
                    </label>
                    <Button
                      className="mt-2"
                      variant="destructive"
                      disabled={busy || resetSaveName.trim().length < 2}
                      onClick={() => exec({ action: "reset_corrupt_save", name: resetSaveName.trim() }, `ATENÇÃO: Substituir o save atual de ${displayName} por um novo personagem "${resetSaveName.trim()}"? (Um backup automático será salvo antes.)`)}
                    >
                      <Wrench size={14} /> Recriar Save Limpo
                    </Button>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </dialog>
  );
}
