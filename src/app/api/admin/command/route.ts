import {getAdmin} from "@/lib/guard";
import {adminFetch} from "@/lib/admin-api";
import {z} from "zod";
export const dynamic="force-dynamic";
const schema=z.object({requestId:z.string().uuid(),action:z.enum(["announce","grant_item","adjust_zeny","kick","suspend","unsuspend"]),reason:z.string().min(6).max(200),ref:z.string().max(2048).optional(),message:z.string().max(160).optional(),item:z.string().max(80).optional(),amount:z.number().int().optional(),hours:z.number().int().optional()}).strict();
export async function POST(req:Request){
 const admin=await getAdmin();
 if(!admin)return Response.json({error:"Forbidden"},{status:403});
 if(req.headers.get("origin")!==new URL(process.env.BETTER_AUTH_URL!).origin||!req.headers.get("content-type")?.includes("application/json"))return Response.json({error:"Forbidden origin"},{status:403});
 const text=await req.text();if(text.length>8192)return Response.json({error:"Payload too large"},{status:413});
 try{const cmd=schema.parse(JSON.parse(text));const res=await adminFetch("/internal/admin/command",{method:"POST",headers:{"Content-Type":"application/json","X-Admin-Actor":admin.email},body:JSON.stringify(cmd)});return Response.json(await res.json(),{status:res.status,headers:{"Cache-Control":"private, no-store"}});}
 catch(e){return Response.json({error:e instanceof z.ZodError?"Comando inválido":"API indisponível"},{status:e instanceof z.ZodError?400:503});}
}
