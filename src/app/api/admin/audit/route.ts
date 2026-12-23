import {operator} from "@/lib/liveops-proxy";
import {adminFetch} from "@/lib/admin-api";
export const dynamic="force-dynamic";
export async function GET(req:Request){
 const admin=await operator("audit");if(!admin)return Response.json({error:"Forbidden"},{status:403});
 const u=new URL(req.url),q=new URLSearchParams();
 q.set("offset",String(Math.max(0,Math.min(1000000,Math.floor(Number(u.searchParams.get("offset"))||0)))));
 const action=u.searchParams.get("action");if(action&&["announce","grant_item","adjust_zeny","adjust_runar","kick","suspend","unsuspend","mod_set_status","mod_add_note","mod_mute","mod_unmute","schedule_announcement","cancel_announcement","revoke_announcement","emit_announcement","backup_bookmark","backup_verify"].includes(action))q.set("action",action);
 try{const res=await adminFetch("/internal/admin/audit?"+q,{headers:{"X-Admin-Actor":admin.email}});return Response.json(await res.json(),{status:res.status,headers:{"Cache-Control":"private, no-store"}});}
 catch{return Response.json({error:"API indisponível"},{status:503});}
}