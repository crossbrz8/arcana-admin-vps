import {backend,operator,reply} from "@/lib/liveops-proxy";export const dynamic="force-dynamic";
export async function GET(){const a=await operator("economy");if(!a)return reply({error:"Sem permissão."},403);try{const r=await backend("/internal/admin/readiness",a.email);return r.error??reply(r.data);}catch{return reply({error:"Verificação de prontidão indisponível."},503);}}
