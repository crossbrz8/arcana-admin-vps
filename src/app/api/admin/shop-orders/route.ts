import { z } from "zod";
import { getAdmin } from "@/lib/guard";
import { isLocalOrigin, reply } from "@/lib/liveops-proxy";
import { boundedBody } from "@/lib/bounded-body";
import { forwardToWorld, parseWorldEnv } from "@/lib/world-proxy";
import { COMMAND_ERROR_MESSAGES } from "@/lib/gm-commands";

// The orders of LOJA ARCANA (ARCANA and the Founder Pack) and the switch of the sale. Only the owner. The rules live in the game (server/shop.mjs).
export const dynamic = "force-dynamic";

const PATH = "/internal/admin/shop";
const MESSAGES: Record<string, string> = {
  ...COMMAND_ERROR_MESSAGES,
  order_not_pending: "Esse pedido já foi decidido. Atualize a lista.",
  order_not_paid: "Esse pedido não está confirmado.",
  order_not_refundable: "Só o Pacote Fundador se desfaz por aqui.",
  founder_changed: "O pacote dessa conta mudou depois do pedido. Num reembolso, desfaça primeiro o pedido mais novo; num pagamento, recuse e peça um pedido novo.",
  payment_incomplete: "Para abrir a venda, preencha a chave Pix, o nome e a cidade.",
  shop_changed: "Outra pessoa mudou a loja antes. Atualize e refaça.",
  invalid_patch: "O servidor do jogo ainda não tem a venda do Pacote Fundador. Atualize o jogo primeiro.",
  invalid_action: "O servidor do jogo ainda não tem o reembolso. Atualize o jogo primeiro.",
};

const common = { requestId: z.uuid(), reason: z.string().trim().min(6).max(200) };
const input = z.discriminatedUnion("action", [
  z.strictObject({ ...common, action: z.literal("confirm_order"), id: z.uuid() }),
  z.strictObject({ ...common, action: z.literal("reject_order"), id: z.uuid() }),
  z.strictObject({ ...common, action: z.literal("refund_order"), id: z.uuid() }),
  z.strictObject({
    ...common, action: z.literal("update_shop"), revision: z.number().int().min(0),
    patch: z.strictObject({
      pay: z.strictObject({ on: z.boolean(), key: z.string().trim().max(77), name: z.string().trim().max(25), city: z.string().trim().max(15) }),
      founder: z.strictObject({ on: z.boolean() }),
    }),
  }),
]);

const text = async (response: Response, fallback: string) => {
  const payload = await response.json().catch(() => null);
  return MESSAGES[typeof payload?.error === "string" ? payload.error : ""] || fallback;
};

export async function GET(req: Request) {
  const admin = await getAdmin();
  if (admin?.role !== "owner") return reply({ error: "Somente responsável." }, 403);
  const u = new URL(req.url);
  const status = z.enum(["pending", "paid", "rejected", "cancelled", "refunded", "all"]).safeParse(u.searchParams.get("status") ?? "pending");
  const offset = z.coerce.number().int().min(0).max(100000).safeParse(u.searchParams.get("offset") ?? "0");
  if (!status.success || !offset.success) return reply({ error: "Filtro inválido." }, 400);
  const sent = await forwardToWorld({ environment: parseWorldEnv(u.searchParams.get("environment")), path: `${PATH}?orders=${status.data}&offset=${offset.data}`, actor: admin.email, role: admin.role });
  if (!sent.ok) return reply({ error: sent.error }, sent.status);
  if (!sent.response.ok) return reply({ error: await text(sent.response, "Loja indisponível neste ambiente.") }, sent.response.status);
  // The game answers with the whole shop: the screen needs only this.
  const d = await sent.response.json().catch(() => null);
  if (!d?.config) return reply({ error: "Resposta inválida do servidor." }, 502);
  const { on, key, name, city } = d.config.pay;
  return reply({ orders: d.orders, total: d.total, sums: d.sums, revision: d.revision, manage: d.capabilities.manage === true, shopOpen: d.config.open === true, pay: { on, key, name, city }, founder: d.config.founder ? { on: d.config.founder.on === true } : null });
}

export async function POST(req: Request) {
  const admin = await getAdmin();
  if (admin?.role !== "owner") return reply({ error: "Somente responsável." }, 403);
  if (!isLocalOrigin(req)) return reply({ error: "Origem não autorizada." }, 403);
  const environment = parseWorldEnv(new URL(req.url).searchParams.get("environment"));
  let raw: string;
  try { raw = await boundedBody(req, 4096); } catch { return reply({ error: "Pedido muito grande." }, 413); }
  let parsed;
  try { parsed = input.safeParse(JSON.parse(raw)); } catch { return reply({ error: "JSON inválido." }, 400); }
  if (!parsed.success) return reply({ error: "Confira os campos. O motivo precisa de pelo menos 6 letras." }, 400);
  const target = parsed.data.action === "update_shop" ? "shop" : parsed.data.id;
  if (environment === "production" && (req.headers.get("X-Arcana-Confirm-Environment") !== "production" || req.headers.get("X-Arcana-Confirm-Target") !== target)) return reply({ error: "Confirme o servidor oficial." }, 400);
  const sent = await forwardToWorld({ environment, path: PATH, method: "POST", actor: admin.email, role: admin.role, body: JSON.stringify(parsed.data) });
  if (!sent.ok) return reply({ error: sent.error }, sent.status);
  if (!sent.response.ok) return reply({ error: await text(sent.response, "O servidor recusou a operação.") }, sent.response.status);
  return reply(await sent.response.json().catch(() => ({ ok: true })));
}
