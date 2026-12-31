import { z } from "zod";

const id = z.string().regex(/^[A-Za-z0-9_-]{1,80}$/);
const productId = z.string().regex(/^[a-z]+:[A-Za-z0-9_-]{1,80}$/);
const reports = z.enum(["open", "reviewing", "resolved", "dismissed"]);
const gear = { spirit: id, gear: id };
const validCategories = z.enum(["harassment", "cheating", "spam", "inappropriate_name", "other"]);
const ref = z.string().min(58).max(2048).regex(/^[a-f0-9]+$/).refine(v => v.length % 2 === 0);
const common = { requestId: z.uuid(), reason: z.string().trim().min(6).max(200), ref };
export const WALLET_MAX = 999999999;
export const OFFICIAL_MAX = { adjust_runar: 100000 } as const;

export const worldCommandSchema = z.discriminatedUnion("action", [
  z.strictObject({ requestId: z.uuid(), reason: z.string().trim().min(6).max(200), action: z.literal("announce"), message: z.string().trim().min(1).max(160) }),
  z.strictObject({ ...common, action: z.literal("grant_item"), item: z.string().min(1).max(80), amount: z.number().int().min(1).max(100) }),
  z.strictObject({ ...common, action: z.literal("adjust_runar"), amount: z.number().int().min(-WALLET_MAX).max(WALLET_MAX).refine(v => v !== 0) }),
  z.strictObject({ ...common, action: z.literal("adjust_arcana"), amount: z.number().int().min(-WALLET_MAX).max(WALLET_MAX).refine(v => v !== 0) }),
  z.strictObject({ ...common, action: z.literal("grant_seal"), item: id, amount: z.number().int().min(1).max(10) }),
  z.strictObject({ ...common, ...gear, action: z.literal("socket_seal"), item: id, expectedSeals: z.array(id).max(32) }),
  z.strictObject({ ...common, ...gear, action: z.literal("unsocket_seal"), item: id, expectedSeals: z.array(id).max(32) }),
  z.strictObject({ ...common, ...gear, action: z.literal("inscribe_rune"), rune: id, expectedRunes: z.array(id).max(32), index: z.number().int().min(0).max(31).optional() }),
  z.strictObject({ ...common, ...gear, action: z.literal("remove_rune"), rune: id, expectedRunes: z.array(id).max(32) }),
  z.strictObject({ ...common, action: z.literal("open_report"), category: validCategories }),
  z.strictObject({ ...common, action: z.literal("triage_report"), reportId: z.uuidv4(), expectedStatus: reports, status: reports }),
  z.strictObject({ ...common, action: z.literal("kick") }),
  z.strictObject({ ...common, action: z.literal("suspend"), hours: z.number().int().min(1).max(168) }),
  z.strictObject({ ...common, action: z.literal("unsuspend") }),
  z.strictObject({ ...common, action: z.literal("ban_permanent") }),
  z.strictObject({ ...common, action: z.literal("make_gm") }),
  z.strictObject({ ...common, action: z.literal("remove_gm") }),
  z.strictObject({ ...common, action: z.literal("make_streamer") }),
  z.strictObject({ ...common, action: z.literal("remove_streamer") }),
  z.strictObject({ ...common, action: z.literal("set_founder"), tier: z.enum(["aurora", "zenite", "eterno", "none"]), kind: z.enum(["sale", "test"]) }),
  z.strictObject({ requestId: common.requestId, reason: common.reason, action: z.literal("open_founders"), epoch: z.number().int().min(1), ref: z.literal("founders") }),
  // Full GM commands
  z.strictObject({ ...common, action: z.literal("grant_any_item"), item: id, amount: z.number().int().min(1).max(9999), target: z.enum(["inventory", "storage"]).optional() }),
  z.strictObject({ ...common, action: z.literal("remove_item"), item: id, amount: z.number().int().min(1).max(9999), target: z.enum(["inventory", "storage"]).optional() }),
  z.strictObject({ ...common, action: z.literal("equip_item"), spirit: id.optional(), item: id, slot: id.optional() }),
  z.strictObject({ ...common, action: z.literal("unequip_slot"), spirit: id.optional(), slot: id }),
  z.strictObject({ ...common, action: z.literal("set_forge"), gear: id, refine: z.number().int().min(0).max(10).optional(), enchant: z.enum(["fire", "water", "earth", "air", "arcane"]).nullable().optional(), rarity: z.enum(["common", "uncommon", "rare", "epic", "legendary", "ancestral"]).optional() }),
  z.strictObject({ ...common, action: z.literal("grant_cosmetic"), productId }),
  z.strictObject({ ...common, action: z.literal("revoke_cosmetic"), productId }),
  z.strictObject({ ...common, action: z.literal("grant_bundle"), bundleId: id }),
  z.strictObject({ ...common, action: z.literal("set_mount_mastery"), species: id, level: z.number().int().min(1).max(3) }),
  z.strictObject({ ...common, action: z.literal("set_currency"), currency: z.enum(["runar", "arcana"]), amount: z.number().int().min(0).max(WALLET_MAX) }),
  z.strictObject({ ...common, action: z.literal("set_level"), spirit: id.optional(), level: z.number().int().min(1).max(100), exp: z.number().int().min(0).optional() }),
  z.strictObject({ ...common, action: z.literal("set_class"), spirit: id, tier: z.number().int().min(0).max(4), switchActive: z.boolean().optional() }),
  z.strictObject({ ...common, action: z.literal("set_stats"), spirit: id.optional(), stats: z.partialRecord(z.enum(["power", "ether", "vigor", "flow", "attune", "omen"]), z.number().int().min(1).max(99)).optional(), statPoints: z.number().int().min(0).max(9999).optional(), reset: z.boolean().optional() }),
  z.strictObject({ ...common, action: z.literal("unlock_spells"), spirit: id.optional(), mode: z.enum(["all", "spirit", "list"]).optional(), spells: z.array(id).max(200).optional(), schoolLevel: z.number().int().min(1).max(10).optional() }),
  z.strictObject({ ...common, action: z.literal("heal_player"), spirit: id.optional() }),
  z.strictObject({ ...common, action: z.literal("warp_player"), map: id, x: z.number().min(0).max(500).optional(), z: z.number().min(0).max(500).optional() }),
  z.strictObject({ ...common, action: z.literal("set_quest"), questId: id, mode: z.enum(["complete", "reset", "stage"]), stage: z.number().int().min(0).max(99).optional() }),
  z.strictObject({ ...common, action: z.literal("reset_dungeons"), dungeonId: id.optional() }),
  z.strictObject({ ...common, action: z.literal("mute_player"), hours: z.number().int().min(1).max(720) }),
  z.strictObject({ ...common, action: z.literal("unmute_player") }),
  z.strictObject({ ...common, action: z.literal("revoke_sessions") }),
  z.strictObject({ ...common, action: z.literal("restore_checkpoint"), checkpoint: z.enum(["legacy_saves", "pre_runar", "pre_weapon_skills_v1", "admin_recovery_snapshots"]) }),
  z.strictObject({ ...common, action: z.literal("reset_corrupt_save"), name: z.string().trim().min(2).max(14) }),
]);

export const MODERATOR_ACTIONS = new Set([
  "announce", "kick", "suspend", "unsuspend", "mute_player", "unmute_player", "open_report", "triage_report",
]);

export const COMMAND_ERROR_MESSAGES: Record<string, string> = {
  identity_migration_required: "Identidade administrativa precisa ser inicializada pelo responsável.",
  identity_key_changed: "Chave de identidade administrativa inválida; operação bloqueada.",
  identity_legacy_key_mismatch: "Chave histórica não corresponde; operação bloqueada.",
  permanent_ban_active: "Remova o banimento permanente explicitamente antes de aplicar suspensão temporária.",
  admin_rate_limited: "Limite administrativo por minuto atingido.",
  admin_daily_currency_limit: "Limite diário de moeda atingido.",
  balance_limit: "O saldo do jogador precisa ficar entre 0 e 999.999.999.",
  request_conflict: "Operação com este ID já foi registrada com outros dados.",
  busy: "O save está sendo sincronizado. Aguarde e tente novamente.",
  save_failed: "Save não confirmado. Operação bloqueada.",
  character_dead: "Personagem morto. Use Curar/Reviver primeiro.",
  wallet_unavailable: "Conta sem carteira compatível.",
  item_not_grantable: "Item não permitido.",
  insufficient_runar: "Saldo insuficiente.",
  invalid_ref: "Referência de jogador inválida.",
  already_bought: "Essa conta comprou o pacote: não dá para trocar por um teste.",
  not_founder: "Essa conta não tem o Pacote Fundador.",
  world_changed: "A abertura oficial já foi feita. Atualize a página.",
  not_available: "O servidor do jogo ainda não tem as entregas de fundador.",
  player_online: "Desconecte o jogador antes de restaurar ou reiniciar o save.",
  checkpoint_not_found: "Checkpoint de backup não encontrado para esta conta.",
  unreadable_save: "Save corrompido ou ilegível. Use a aba Recuperação para restaurar ou reiniciar.",
  slot_empty: "Este slot já está vazio.",
};
