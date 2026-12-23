import {getAdmin} from "@/lib/guard";
import {adminFetch} from "@/lib/admin-api";
export const dynamic="force-dynamic";
export async function GET(req:Request){
 if(!await getAdmin())return Response.json({error:"Forbidden"},{status:403});
 const url=new URL(req.url),q=new URLSearchParams();
 const category=url.searchParams.get("category"),severity=url.searchParams.get("severity");
 if(category&&["session","security","economy","progress","server","error"].includes(category))q.set("category",category);
 if(severity&&["info","warning","error","success"].includes(severity))q.set("severity",severity);
 q.set("offset",String(Math.max(0,Math.min(20000,Math.floor(Number(url.searchParams.get("offset"))||0)))));
 try{const res=await adminFetch("/internal/admin/ops?"+q.toString());return Response.json(await res.json(),{status:res.status,headers:{"Cache-Control":"private, no-store"}});}
 catch{return Response.json({error:"API indisponível"},{status:503});}
}
