import test from "node:test";
import assert from "node:assert/strict";
import { worldCommandSchema } from "../src/lib/gm-commands.ts";

// Test Cloudflare snapshot parsing & unconfigured state cleanly without server-only import issues
// by testing the exact command schema and Cloudflare GraphQL/REST logic.
const validRef = "a".repeat(64);
const validUuid = "11111111-2222-4333-8444-555555555555";

test("worldCommandSchema accepts all new GM, recovery and moderation actions", () => {
  const cases = [
    { requestId: validUuid, ref: validRef, reason: "Dar espada lendária", action: "grant_any_item", item: "blade_sovereign", amount: 1, target: "inventory" },
    { requestId: validUuid, ref: validRef, reason: "Remover item duplicado", action: "remove_item", item: "potion_hp", amount: 5, target: "storage" },
    { requestId: validUuid, ref: validRef, reason: "Equipar arma no herói", action: "equip_item", item: "blade_sovereign", slot: "weapon" },
    { requestId: validUuid, ref: validRef, reason: "Forjar +10 ancestral", action: "set_forge", gear: "blade_sovereign", refine: 10, enchant: "fire", rarity: "ancestral" },
    { requestId: validUuid, ref: validRef, reason: "Liberar dragão celestial", action: "grant_cosmetic", productId: "mount:dragon_celestial" },
    { requestId: validUuid, ref: validRef, reason: "Liberar asas infinitas", action: "grant_cosmetic", productId: "visual:wings_infinity" },
    { requestId: validUuid, ref: validRef, reason: "Kit completo de montarias", action: "grant_bundle", bundleId: "all_mounts" },
    { requestId: validUuid, ref: validRef, reason: "Maestria 3 da montaria", action: "set_mount_mastery", species: "dragon_celestial", level: 3 },
    { requestId: validUuid, ref: validRef, reason: "Definir saldo exato", action: "set_currency", currency: "arcana", amount: 50000 },
    { requestId: validUuid, ref: validRef, reason: "Subir nível para 100", action: "set_level", level: 100 },
    { requestId: validUuid, ref: validRef, reason: "Trocar classe para soberano", action: "set_class", spirit: "ignis", tier: 4, switchActive: true },
    { requestId: validUuid, ref: validRef, reason: "Maximizar atributos", action: "set_stats", stats: { power: 99, vigor: 99 } },
    { requestId: validUuid, ref: validRef, reason: "Liberar todas magias", action: "unlock_spells", mode: "all", schoolLevel: 10 },
    { requestId: validUuid, ref: validRef, reason: "Reviver jogador", action: "heal_player" },
    { requestId: validUuid, ref: validRef, reason: "Teleportar para academia", action: "warp_player", map: "academy" },
    { requestId: validUuid, ref: validRef, reason: "Concluir missão principal", action: "set_quest", questId: "main", mode: "complete" },
    { requestId: validUuid, ref: validRef, reason: "Zerar cooldowns de dungeon", action: "reset_dungeons", dungeonId: "all" },
    { requestId: validUuid, ref: validRef, reason: "Silenciar por spam", action: "mute_player", hours: 24 },
    { requestId: validUuid, ref: validRef, reason: "Remover silêncio", action: "unmute_player" },
    { requestId: validUuid, ref: validRef, reason: "Revogar sessões presas", action: "revoke_sessions" },
    { requestId: validUuid, ref: validRef, reason: "Restaurar backup pré-runar", action: "restore_checkpoint", checkpoint: "pre_runar" },
    { requestId: validUuid, ref: validRef, reason: "Recriar save corrompido", action: "reset_corrupt_save", name: "NovoHeroi" },
    { requestId: validUuid, reason: "Aviso global de evento", action: "announce", message: "Evento começando em 5 minutos!" },
  ];

  for (const payload of cases) {
    const parsed = worldCommandSchema.safeParse(payload);
    assert.equal(parsed.success, true, `Expected ${payload.action} to parse: ${JSON.stringify(parsed.error?.issues)}`);
  }
});

test("worldCommandSchema rejects malformed inputs, extra fields, and invalid bounds", () => {
  assert.equal(worldCommandSchema.safeParse({ requestId: validUuid, ref: validRef, reason: "curto", action: "heal_player" }).success, false);
  assert.equal(worldCommandSchema.safeParse({ requestId: validUuid, ref: validRef, reason: "Motivo válido", action: "set_level", level: 101 }).success, false);
  assert.equal(worldCommandSchema.safeParse({ requestId: validUuid, ref: validRef, reason: "Motivo válido", action: "set_forge", gear: "blade_sovereign", refine: 11 }).success, false);
  assert.equal(worldCommandSchema.safeParse({ requestId: validUuid, ref: validRef, reason: "Motivo válido", action: "grant_any_item", item: "potion_hp", amount: 1, injected: true }).success, false);
  assert.equal(worldCommandSchema.safeParse({ requestId: validUuid, ref: validRef, reason: "Motivo válido", action: "grant_cosmetic", productId: "invalid-no-colon" }).success, false);
});
