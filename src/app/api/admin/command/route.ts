import {boundedBody} from "@/lib/bounded-body";
import {can,commandPermission} from "@/lib/roles";
import {getAdmin} from "@/lib/guard";
import {adminFetch} from "@/lib/admin-api";
import {z} from "zod";
export const dynamic="force-dynamic";
const schema=z.object({requestId:z.string().uuid(),action:z.enum(["announce","grant_item","adjust_zeny","adjust_runar","kick","suspend","unsuspend"]),reason:z.string().min(6).max(200),ref:z.string().max(2048).optional(),message:z.string().max(160).optional(),item:z.string().max(80).optional(),amount:z.number().int().optional(),hours:z.number().int().optional()}).strict();
export async function POST(req:Request){
 const admin=await getAdmin();
 if(!admin)return Response.json({error:"Forbidden"},{status:403});
 if(req.headers.get("origin")!==new URL(process.env.BETTER_AUTH_URL!).origin||!req.headers.get("content-type")?.includes("application/json"))return Response.json({error:"Forbidden origin"},{status:403});
 let text:string;try{text=await boundedBody(req,8192)}catch{return Response.json({error:"Pedido muito grande ou ilegível."},{status:413,headers:{"Cache-Control":"private, no-store"}})};
 try{const cmd=schema.parse(JSON.parse(text));if(cmd.action==="adjust_runar"&&(!cmd.ref||!Number.isInteger(cmd.amount)||!cmd.amount||Math.abs(cmd.amount)>100000))return Response.json({error:"Variação de RUNAR inválida."},{status:400});const permission=commandPermission(cmd.action);if(!permission||!can(admin.role,permission))return Response.json({error:"Sem permissão"},{status:403,headers:{"Cache-Control":"private, no-store"}});const res=await adminFetch("/internal/admin/command",{method:"POST",headers:{"Content-Type":"application/json","X-Admin-Actor":admin.email},body:JSON.stringify(cmd)});return Response.json(await res.json(),{status:res.status,headers:{"Cache-Control":"private, no-store"}});}
 catch(e){return Response.json({error:e instanceof z.ZodError?"Comando inválido":"API indisponível"},{status:e instanceof z.ZodError?400:503});}
}
