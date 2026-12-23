import {getAdmin} from "@/lib/guard";
import {adminFetch} from "@/lib/admin-api";
export const dynamic="force-dynamic";
export async function GET(req:Request){
 if(!await getAdmin())return Response.json({error:"Forbidden"},{status:403});
 const u=new URL(req.url),q=new URLSearchParams();
 q.set("offset",String(Math.max(0,Math.min(1000000,Math.floor(Number(u.searchParams.get("offset"))||0)))));
 const action=u.searchParams.get("action");if(action&&["announce","grant_item","adjust_zeny","kick","suspend","unsuspend"].includes(action))q.set("action",action);
 try{const res=await adminFetch("/internal/admin/audit?"+q);return Response.json(await res.json(),{status:res.status,headers:{"Cache-Control":"private, no-store"}});}
 catch{return Response.json({error:"API indisponível"},{status:503});}
}