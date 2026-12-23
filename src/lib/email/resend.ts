import "server-only";
import {recipientAddress} from "./tester-invite";
import {setting,sessionNamespace} from "@/lib/runtime";
import type {InviteDraft} from "@/lib/beta-invite-types";
export {mailDigest} from "./mail-digest.mjs";

export type MailState="not-requested"|"pending"|"uncertain"|"rejected"|"provider-accepted"|"unavailable";
export type MailStatus={state:MailState;acceptedAt?:string};
type Config={key:string;from:string;testRecipient?:string};
export function resendConfig():Config|null {
 try {
  const key=setting("RESEND_API_KEY")??"",from=recipientAddress(setting("RESEND_FROM_EMAIL")??"").toLowerCase();
  const allowed=setting("RESEND_TEST_RECIPIENT"),testRecipient=allowed?recipientAddress(allowed).toLowerCase():undefined;
  // Resend test sender is restricted to an explicit configured mailbox.
  if(!/^re_[A-Za-z0-9_-]{10,200}$/.test(key))return null;
  const sandbox=from==="onboarding@resend.dev";
  if(/(?:^|\.)resend\.dev$/i.test(from.split("@")[1])&&(!sandbox||!testRecipient))return null;
  // A verified sending domain is not enough: a rewritten link could expose a private pass.
  // This is an explicit operator assertion, not an independent audit of Resend account settings.
  if(!sandbox&&setting("RESEND_TRACKING_DISABLED")!=="true")return null;
  return {key,from:"Arcana <"+from+">",testRecipient};
 }catch{return null;}
}
export function mailBody(config:Config,email:string,draft:InviteDraft){
 return {from:config.from,to:[recipientAddress(email)],subject:draft.subject,html:draft.html,text:draft.text};
}

type Namespace={idFromName:(name:string)=>unknown;get:(id:unknown)=>{fetch:(r:Request)=>Promise<Response>}};
export function mailRegistry(){
 try{
  const ns=sessionNamespace() as Namespace|undefined;
  if(!ns?.idFromName||!ns.get)return null;
  const stub=ns.get(ns.idFromName("arcana-beta-email-dispatch-v1"));
  return {ask:async(op:"register"|"claim"|"finish"|"status",payload:unknown)=>{
   const r=await stub.fetch(new Request("https://admin-sessions.invalid/beta-mail/"+op,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)}));
   if(!r.ok)throw Error("mail_registry_unavailable");
   return await r.json();
  }};
 }catch{return null;}
}
export async function sendViaResend(config:Config,id:string,payload:ReturnType<typeof mailBody>){
 try {
  const res=await fetch("https://api.resend.com/emails",{method:"POST",redirect:"error",cache:"no-store",signal:AbortSignal.timeout(12000),headers:{"Authorization":"Bearer "+config.key,"Content-Type":"application/json","Idempotency-Key":"arcana-beta-invite/"+id},body:JSON.stringify(payload)});
  if(res.ok){
   // Only a successful accepted ID is considered acceptance. Do not echo or log provider content.
   const value=await res.json();
   return typeof value?.id==="string"&&/^[0-9a-f-]{36}$/i.test(value.id)? "provider-accepted" as const:"uncertain" as const;
  }
  // Concurrent idempotency requests, rate limits and 5xx must not be called definitive rejections.
  return [400,401,403,404,422].includes(res.status)?"rejected" as const:"uncertain" as const;
 }catch{return "uncertain" as const;}
}
