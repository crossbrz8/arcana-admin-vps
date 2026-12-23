import {z} from "zod";
import {getAdmin} from "@/lib/guard";
import {betaBinding,setting} from "@/lib/runtime";
import {adminOrigin} from "@/lib/access-session";
import {sameJsonOrigin} from "@/lib/access.mjs";
import {boundedBody} from "@/lib/bounded-body";
import {buildTesterInviteEmail,buildTesterInvitePreview,recipientAddress} from "@/lib/email/tester-invite";
export const dynamic="force-dynamic";
const root="https://arcana-test-internal.invalid/v1/beta/invites";
const publicRealm="https://project-arcana-test.crossbrz8.workers.dev";
const address=z.string().trim().max(254).pipe(z.email()).transform(v=>v.toLowerCase());
const id=z.uuid();
const row=z.object({id,email:address,status:z.enum(["pending","accepted","expired","revoked"]),createdAt:z.iso.datetime(),expiresAt:z.iso.datetime(),acceptedAt:z.iso.datetime().nullable(),revokedAt:z.iso.datetime().nullable()});
const input=z.discriminatedUnion("action",[z.strictObject({action:z.literal("create"),email:address}),z.strictObject({action:z.literal("revoke"),id})]);
const json=(data:unknown,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store","Vary":"Cookie","Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff"}});
const problem=(message:string,status:number)=>json({error:message},status);
const offline=()=>problem("O serviço de convites de teste não está disponível. Nenhum e-mail foi enviado.",503);
async function run(req:Request,method:"GET"|"POST"){
 const a=await getAdmin();
 if(!a||a.role!=="owner")return problem("Acesso restrito ao responsável.",403);
 if(method==="POST"&&!sameJsonOrigin(req,adminOrigin()))return problem("Origem não autorizada.",403);
 if(method==="GET"&&new URL(req.url).searchParams.get("modelo")==="1")return json({html:buildTesterInvitePreview("pt-BR").html});
 const binding=betaBinding(),token=setting("STAGING_BETA_ADMIN_TOKEN");
 if(!binding||!token||token.length<32)return offline();
 let url=root,payload:undefined|{email:string}|{id:string};
 if(method==="POST"){
  let raw;try{raw=await boundedBody(req,1024)}catch{return problem("Pedido muito grande ou ilegível.",413)}
  let data;try{data=input.safeParse(JSON.parse(raw))}catch{return problem("Pedido inválido.",400)}
  if(!data.success)return problem("Confira o endereço de e-mail ou o convite escolhido.",400);
  if(data.data.action==="create"){try{payload={email:recipientAddress(data.data.email)}}catch{return problem("Confira o endereço de e-mail.",400);}}
  else{url+="/revoke";payload={id:data.data.id};}
 }
 const headers=new Headers({"Authorization":"Bearer "+token,"X-Arcana-Actor":a.email.toLowerCase(),"X-Arcana-Role":"owner","Accept":"application/json"});
 if(payload)headers.set("Content-Type","application/json");
 try{
  const res=await binding.fetch(new Request(url,{method,headers,redirect:"error",body:payload?JSON.stringify(payload):undefined,signal:AbortSignal.timeout(8000)}));
  if(!res.ok){const messages:Record<number,string>={400:"Confira os dados do convite.",404:"Convite não encontrado.",409:"Este convite já existe ou mudou de estado. Atualize a lista.",429:"Muitas solicitações. Aguarde antes de tentar novamente."};return messages[res.status]?problem(messages[res.status],res.status):offline();}
  const body=await res.json();
  if(method==="GET"){const result=z.object({invites:z.array(row).max(200)}).parse(body);return json(result);}
  const invite=row.parse(body.invite);
  if(payload&&"email" in payload){
   if(invite.email!==payload.email||invite.status!=="pending")return offline();
   const link=new URL(body.url);
   if(link.origin!==publicRealm||link.username||link.password||link.pathname!=="/invite"||link.search||!/^#beta\.[A-Za-z0-9_-]{43}$/.test(link.hash))return offline();
   return json({invite,draft:buildTesterInviteEmail({recipient:invite.email,inviteUrl:link.href,expiresAt:invite.expiresAt,locale:"pt-BR"})},201);
  }
  return payload&&"id" in payload&&invite.id===payload.id&&invite.status==="revoked"?json({invite}):offline();
 }catch{return offline();}
}
export async function GET(req:Request){return run(req,"GET");}
export async function POST(req:Request){return run(req,"POST");}