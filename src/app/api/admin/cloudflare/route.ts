import { operator, reply } from "@/lib/liveops-proxy";
import { fetchCloudflareSnapshot, type CloudflareRange } from "@/lib/cloudflare-api";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const admin = await operator("analytics");
  if (!admin) return reply({ error: "Sem permissão." }, 403);
  const url = new URL(req.url);
  const rawRange = url.searchParams.get("range") || "24h";
  const range: CloudflareRange = rawRange === "6h" || rawRange === "7d" ? rawRange : "24h";
  const bypassCache = url.searchParams.get("refresh") === "1";
  const data = await fetchCloudflareSnapshot(range, { bypassCache });
  return reply(data);
}
