import {z} from "zod";
import {getAdmin} from "@/lib/guard";
import {stageControlBinding,setting} from "@/lib/runtime";
import {isLocalOrigin,reply} from "@/lib/liveops-proxy";
import {boundedBody} from "@/lib/bounded-body";
import {can} from "@/lib/roles";
export const dynamic="force-dynamic";
const origin="https://arcana-stage-control.invalid";
const ref=z.string().min(58).max(2048).regex(/^[a-f0-9]+$/).refine(v=>v.length%2===0);
const offset=z.coerce.number().int().min(0).max(1000000);
const common={requestId:z.uuid(),reason:z.string().trim().min(6).max(200),ref};
const commands=z.discriminatedUnion("action",[
 z.strictObject({...common,action:z.literal("grant_item"),item:z.string().min(1).max(80),amount:z.number().int().min(1).max(100)}),
 z.strictObject({...common,action:z.literal("adjust_runar"),amount:z.number().int().min(-100000).max(100000).refine(v=>v!==0)}),
 z.strictObject({...common,action:z.literal("kick")}),
 z.strictObject({...common,action:z.literal("suspend"),hours:z.number().int().min(1).max(168)}),
 z.strictObject({...common,action:z.literal("unsuspend")}),
 z.strictObject({...common,action:z.literal("ban_permanent")}),
]);
const list=z.strictObject({q:z.string().trim().max(64).refine(s=>!s.includes("@")&&!/[\p{Cc}\p{Cf}]/u.test(s)),status:z.enum(["all","online","offline","reconnecting","connected"]),offset});
const history=z.strictObject({ref,kind:z.enum(["actions","reports","sanctions","sessions"]),offset});
const detail=z.strictObject({ref});
const audit=z.strictObject({offset});
const offline=()=>reply({error:"Controle do servidor de teste indisponível. Nenhum ambiente alternativo é usado."},503);
const messages:Record<string,string>={identity_migration_required:"Identidade administrativa precisa ser inicializada pelo responsável.",identity_key_changed:"Chave de identidade administrativa inválida; operação bloqueada.",identity_legacy_key_mismatch:"Chave histórica não corresponde; operação bloqueada.",permanent_ban_active:"Remova o banimento permanente explicitamente antes de aplicar suspensão temporária.",admin_rate_limited:"Limite administrativo por minuto atingido.",admin_daily_currency_limit:"Limite diário de RUNAR atingido.",request_conflict:"Operação com este ID já foi registrada com outros dados.",busy:"O save está sendo sincronizado. Aguarde e tente novamente.",save_failed:"Save não confirmado. Operação bloqueada.",character_dead:"Personagem morto. Operação de economia bloqueada.",wallet_unavailable:"Conta sem carteira compatível.",item_not_grantable:"Item não permitido.",insufficient_runar:"Saldo insuficiente.",invalid_ref:"Referência de jogador inválida."};
async function execute(req:Request){
 const admin=await getAdmin(),method=req.method;
 if(!admin||!can(admin.role,"players")||!["GET","POST"].includes(method))return reply({error:"Sem permissão."},403);
 if(method==="POST"&&!isLocalOrigin(req))return reply({error:"Origem não autorizada."},403);
 const binding=stageControlBinding(),token=setting("STAGING_CONTROL_TOKEN");
 if(!binding||!token||token.length<32)return offline();
 // Fail CLOSED: never use or accept any other service's credential for mutation.
 const rejectedCredentials=["ARCANA_ADMIN_TOKEN","STAGING_BETA_ADMIN_TOKEN","STAGING_PRESENCE_TOKEN","STAGING_DIRECTORY_TOKEN","PRODUCTION_PRESENCE_TOKEN","PRODUCTION_DIRECTORY_TOKEN","ADMIN_SESSION_SECRET","ADMIN_GOOGLE_CLIENT_SECRET"];
 for(const key of rejectedCredentials)if(setting(key)===token)return offline();
 const u=new URL(req.url),op=u.searchParams.get("op");
 let path="",body:string|undefined;
 if(method==="POST"){
  if(u.search)return reply({error:"Pedido inválido."},400);
  let raw;try{raw=await boundedBody(req,8192)}catch{return reply({error:"Pedido muito grande."},413)}
  let parsed;try{parsed=commands.safeParse(JSON.parse(raw));}catch{return reply({error:"Comando inválido."},400)}
  if(!parsed.success)return reply({error:"Comando inválido."},400);
  const cmd=parsed.data;
  if(cmd.action==="ban_permanent"&&admin.role!=="owner"||(["grant_item","adjust_runar"].includes(cmd.action)?!can(admin.role,"economy"):!can(admin.role,"moderate")))return reply({error:"Sem permissão."},403);
  path="/command";body=JSON.stringify(cmd);
 }else{
  const valid=op==="players"?["op","q","status","offset"]:op==="player"?["op","ref"]:op==="history"?["op","ref","kind","offset"]:op==="audit"?["op","offset"]:op==="capabilities"?["op"]:null;
  if(!valid||[...u.searchParams.keys()].some(key=>!valid.includes(key)||u.searchParams.getAll(key).length!==1))return reply({error:"Filtro inválido."},400);
  let data;
  switch(op){
   case "capabilities":path="/capabilities";break;
   case "players":data=list.safeParse({q:u.searchParams.get("q")??"",status:u.searchParams.get("status")??"all",offset:u.searchParams.get("offset")??"0"});if(!data.success)return reply({error:"Filtro inválido."},400);path="/players?"+new URLSearchParams({...data.data,offset:String(data.data.offset)});break;
   case "player":data=detail.safeParse({ref:u.searchParams.get("ref")});if(!data.success)return reply({error:"Referência inválida."},400);path="/player?"+new URLSearchParams(data.data);break;
   case "history":data=history.safeParse({ref:u.searchParams.get("ref"),kind:u.searchParams.get("kind")??"actions",offset:u.searchParams.get("offset")??"0"});if(!data.success)return reply({error:"Filtro inválido."},400);path="/player/history?"+new URLSearchParams({...data.data,offset:String(data.data.offset)});break;
   case "audit":if(!can(admin.role,"ops"))return reply({error:"Sem permissão."},403);data=audit.safeParse({offset:u.searchParams.get("offset")??"0"});if(!data.success)return reply({error:"Filtro inválido."},400);path="/audit?offset="+data.data.offset;break;
  }
 }
 try{
  const headers=new Headers({"Authorization":"Bearer "+token,"X-Admin-Actor":admin.email,"X-Arcana-Role":admin.role,"Accept":"application/json"});if(body)headers.set("Content-Type","application/json");
  const result=await binding.fetch(new Request(origin+"/internal/admin"+path,{method,headers,body,redirect:"error",cache:"no-store",signal:AbortSignal.timeout(8000)}));
  if(result.headers.get("X-Arcana-Control-Environment")!=="playable-test")return offline();
  const payload=await result.json();
  if(!result.ok)return reply({error:messages[payload?.error]??(result.status===403?"Sem permissão.":result.status===429?"Limite de solicitações atingido.":result.status===409?"Operação recusada ou estado alterado.":result.status===404?"Conta não encontrada.":"Controle de teste indisponível.")},result.status);
  if(op==="capabilities"&&(payload.environment!=="playable-test"||payload.role!==admin.role))return offline();
  return reply(payload,result.status);
 }catch{return offline();}
}
export async function GET(req:Request){return execute(req);}
export async function POST(req:Request){return execute(req);}
