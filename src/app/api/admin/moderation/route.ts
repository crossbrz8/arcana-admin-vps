import {moderationInput} from "@/lib/report-contract";
import {backend,isLocalOrigin,operator,reply} from "@/lib/liveops-proxy";
export const dynamic="force-dynamic";
export async function POST(req:Request){const actor=await operator("moderate");if(!actor||!isLocalOrigin(req))return reply({error:"Sem autorização."},403);
 const text=await req.text();if(text.length>4096)return reply({error:"Pedido muito grande."},413);
 let parsed;try{parsed=moderationInput.safeParse(JSON.parse(text));}catch{return reply({error:"JSON inválido."},400);}
 if(!parsed.success)return reply({error:"Comando inválido."},400);
 try{const r=await backend("/internal/admin/moderation",actor.email,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(parsed.data)});return r.error??reply(r.data);}
 catch{return reply({error:"Resposta não confirmada. Repita sem alterar o pedido."},503);}}