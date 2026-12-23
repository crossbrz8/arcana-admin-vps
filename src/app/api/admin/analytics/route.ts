import {analyticsContract} from "@/lib/analytics-contract";
import {backend,operator,reply} from "@/lib/liveops-proxy";
export const dynamic="force-dynamic";
export async function GET(){const actor=await operator("analytics");if(!actor)return reply({error:"Sem permissão."},403);
 try{const r=await backend("/internal/admin/ops?offset=0",actor.email);if(r.error)return r.error;
 const data=analyticsContract.safeParse((r.data as {analytics?:unknown})?.analytics);
 return data.success?reply(data.data):reply({error:"O backend ainda não disponibiliza estas métricas."},503);
 }catch{return reply({error:"Telemetria indisponível."},503);}}