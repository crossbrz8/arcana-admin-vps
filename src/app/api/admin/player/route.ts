import {getAdmin} from "@/lib/guard";
import {adminFetch} from "@/lib/admin-api";
export const dynamic="force-dynamic";
export async function GET(req:Request){
 if(!await getAdmin())return Response.json({error:"Forbidden"},{status:403});
 const ref=new URL(req.url).searchParams.get("ref");
 if(!ref||ref.length>2048)return Response.json({error:"invalid_ref"},{status:400});
 try{const res=await adminFetch("/internal/admin/player?ref="+encodeURIComponent(ref));return Response.json(await res.json(),{status:res.status,headers:{"Cache-Control":"private, no-store"}});}
 catch{return Response.json({error:"API indisponível"},{status:503});}
}
