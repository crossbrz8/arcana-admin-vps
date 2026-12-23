import {operator} from "@/lib/liveops-proxy";
import {adminFetch} from "@/lib/admin-api";
export const dynamic="force-dynamic";
export async function GET(req:Request){
 const admin=await operator("players");if(!admin)return Response.json({error:"Forbidden"},{status:403});
 const ref=new URL(req.url).searchParams.get("ref");
 if(!ref||ref.length>2048)return Response.json({error:"invalid_ref"},{status:400});
 try{const res=await adminFetch("/internal/admin/player?ref="+encodeURIComponent(ref),{headers:{"X-Admin-Actor":admin.email}});return Response.json(await res.json(),{status:res.status,headers:{"Cache-Control":"private, no-store"}});}
 catch{return Response.json({error:"API indisponível"},{status:503});}
}
