import {z} from "zod";
import {reports,reportDetail,statuses} from "@/lib/report-contract";
import {backend,operator,reply} from "@/lib/liveops-proxy";
export const dynamic="force-dynamic";
export async function GET(req:Request){const actor=await operator("reports");if(!actor)return reply({error:"Sem permissão."},403);
 const q=new URL(req.url).searchParams,id=q.get("id"),status=q.get("status")??"open",offset=Number(q.get("offset")??0);
 if((id!==null&&!z.uuid().safeParse(id).success)||!z.enum(statuses).safeParse(status).success||!Number.isSafeInteger(offset)||offset<0||offset>1000000)return reply({error:"Filtro inválido."},400);
 try{const r=await backend(id?"/internal/admin/reports/"+id+"?offset="+offset:"/internal/admin/reports?"+new URLSearchParams({status,offset:String(offset)}),actor.email);if(r.error)return r.error;
 return reply(id?reportDetail.parse(r.data):reports.parse(r.data));}catch{return reply({error:"Fila de moderação indisponível."},503);}}