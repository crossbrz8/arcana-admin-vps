import {z} from "zod";
import {getAdmin} from "@/lib/guard";
import {betaBinding,setting} from "@/lib/runtime";
import {adminOrigin} from "@/lib/access-session";
import {sameJsonOrigin} from "@/lib/access.mjs";
import {boundedBody} from "@/lib/bounded-body";
import {buildTesterInviteEmail,buildTesterInvitePreview,recipientAddress} from "@/lib/email/tester-invite";
import {mailRegistry,resendConfig,mailBody,mailDigest,sendViaResend} from "@/lib/email/resend";
export const dynamic="force-dynamic";
const root="https://arcana-test-internal.invalid/v1/beta/invites";
const address=z.string().trim().max(254).pipe(z.email()).transform(v=>v.toLowerCase());
const id=z.uuid();
const linkPattern=/^https:\/\/project-arcana-test\.crossbrz8\.workers\.dev\/invite#beta\.[A-Za-z0-9_-]{43}$/;
const inviteLink=z.string().length(105).regex(linkPattern);
const row=z.object({id,email:address,status:z.enum(["pending","accepted","expired","revoked"]),createdAt:z.iso.datetime(),expiresAt:z.iso.datetime(),acceptedAt:z.iso.datetime().nullable(),revokedAt:z.iso.datetime().nullable()});
const listing=z.object({invites:z.array(row).max(200)});
const input=z.discriminatedUnion("action",[z.strictObject({action:z.literal("create"),email:address}),z.strictObject({action:z.literal("revoke"),id}),z.strictObject({action:z.literal("send"),id,link:inviteLink})]);
const json=(data:unknown,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store","Vary":"Cookie","Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff"}});
const problem=(message:string,status:number)=>json({error:message},status);
const offline=()=>problem("O serviço de convites de teste não está disponível.",503);
const noMail=()=>problem("Envio pelo painel indisponível. Você ainda pode copiar ou baixar o rascunho.",503);
const ambiguous=()=>problem("O provedor não confirmou a solicitação. Atualize o painel antes de tentar novamente; não considere o e-mail entregue.",503);
async function run(req:Request,method:"GET"|"POST"){
 const a=await getAdmin();
 if(!a||a.role!=="owner")return problem("Acesso restrito ao responsável.",403);
 if(method==="POST"&&!sameJsonOrigin(req,adminOrigin()))return problem("Origem não autorizada.",403);
 if(method==="GET"&&new URL(req.url).searchParams.get("modelo")==="1")return json({html:buildTesterInvitePreview("pt-BR").html});
 const binding=betaBinding(),token=setting("STAGING_BETA_ADMIN_TOKEN");
 if(!binding||!token||token.length<32||[setting("STAGING_CONTROL_TOKEN"),setting("PRODUCTION_CONTROL_TOKEN")].includes(token))return offline();
 const upstream=async (path:string,verb:"GET"|"POST",payload?:object)=>{
  const headers=new Headers({"Authorization":"Bearer "+token,"X-Arcana-Actor":a.email.toLowerCase(),"X-Arcana-Role":"owner","Accept":"application/json"});
  if(payload)headers.set("Content-Type","application/json");
  return binding.fetch(new Request(root+path,{method:verb,headers,redirect:"error",body:payload?JSON.stringify(payload):undefined,signal:AbortSignal.timeout(8000)}));
 };
 const messages:Record<number,string>={400:"Confira os dados do convite.",404:"Convite não encontrado.",409:"Este convite já existe ou mudou de estado. Atualize a lista.",429:"Muitas solicitações. Aguarde antes de tentar novamente."};
 const upstreamError=(status:number)=>messages[status]?problem(messages[status],status):offline();
 const mail=mailRegistry(),config=resendConfig();
 let attempted=false;
 try{
  if(method==="GET"){
   const res=await upstream("","GET");if(!res.ok)return upstreamError(res.status);
   const {invites}=listing.parse(await res.json());
   let states:Record<string,unknown>|null=null;
   if(mail){try{states=(await mail.ask("status",{ids:invites.map(v=>v.id)})).statuses;}catch{/* History is still available without the mail ledger. */}}
   return json({invites:invites.map(invite=>({...invite,mail:states?.[invite.id]??{state:"unavailable"}})),sendingAvailable:!!(config&&mail&&states),testRecipient:config?.testRecipient??null});
  }
  let raw;try{raw=await boundedBody(req,1024)}catch{return problem("Pedido muito grande ou ilegível.",413)}
  let data;try{data=input.safeParse(JSON.parse(raw))}catch{return problem("Pedido inválido.",400)}
  if(!data.success)return problem("Confira os dados do convite.",400);
  const cmd=data.data;
  if(cmd.action==="send"){
   if(!mail||!config)return noMail();
   const res=await upstream("","GET");if(!res.ok)return upstreamError(res.status);
   const invite=listing.parse(await res.json()).invites.find(v=>v.id===cmd.id);
   if(!invite||invite.status!=="pending"||Date.parse(invite.expiresAt)<=Date.now())return problem("O convite não está mais disponível para envio.",409);
   if(config.testRecipient&&config.testRecipient!==invite.email)return problem("O modo de teste do provedor só envia para o endereço configurado.",403);
   const draft=buildTesterInviteEmail({recipient:invite.email,inviteUrl:cmd.link,expiresAt:invite.expiresAt,locale:"pt-BR"});
   const message=mailBody(config,invite.email,draft);
   const claim=await mail.ask("claim",{id:invite.id,digest:await mailDigest(config.key,message)});
   if(claim.code==="accepted")return json({mail:{state:"provider-accepted",acceptedAt:claim.acceptedAt}});
   if(claim.code==="wait"||claim.code==="limit")return problem("Aguarde pelo menos um minuto ou o limite diário antes de tentar novamente.",429);
   if(claim.code==="retry-expired")return problem("Prazo seguro de repetição encerrado. Não envie novamente este convite; confira o histórico do provedor.",409);
   if(claim.code!=="send")return problem("Rascunho desatualizado ou alterado. Revise o convite antes de enviar.",409);
   attempted=true;
   const attempt=await sendViaResend(config,invite.id,message);
   const result=attempt==="rejected"&&claim.priorUncertainty?"uncertain":attempt;
   const state=await mail.ask("finish",{id:invite.id,lease:claim.lease,state:result});
   if(result==="provider-accepted"&&state.state==="provider-accepted")return json({mail:state});
   if(result==="rejected")return problem("O provedor recusou a solicitação. Confira o remetente verificado ou a configuração de envio antes de tentar novamente.",502);
   return ambiguous();
  }
  if(cmd.action==="revoke"){
   const res=await upstream("/revoke","POST",{id:cmd.id});if(!res.ok)return upstreamError(res.status);
   const invite=row.parse((await res.json()).invite);return invite.id===cmd.id&&invite.status==="revoked"?json({invite}):offline();
  }
  let email;try{email=recipientAddress(cmd.email)}catch{return problem("Confira o endereço de e-mail.",400);}
  const res=await upstream("","POST",{email});if(!res.ok)return upstreamError(res.status);
  const body=await res.json(),invite=row.parse(body.invite);
  if(invite.email!==email||invite.status!=="pending")return offline();
  const link=inviteLink.parse(body.url);
  const draft=buildTesterInviteEmail({recipient:invite.email,inviteUrl:link,expiresAt:invite.expiresAt,locale:"pt-BR"});
  // Failure to prepare transactional sending must not destroy the otherwise usable manual draft.
  let sendLink:string|undefined;
  if(mail&&config&&(!config.testRecipient||config.testRecipient===email)){try{const prepared=await mail.ask("register",{id:invite.id,digest:await mailDigest(config.key,mailBody(config,email,draft)),expires:Date.parse(invite.expiresAt)});if(prepared.ok===true)sendLink=link;}catch{/* Manual draft only. */}}
  return json({invite,draft,...(sendLink?{sendLink}:{})},201);
 }catch{return attempted?ambiguous():offline();}
}
export async function GET(req:Request){return run(req,"GET");}
export async function POST(req:Request){return run(req,"POST");}