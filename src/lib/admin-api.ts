import "server-only";
import {stageEnabled} from "@/lib/auth";
import {setting,gameBinding,isCloudflare} from "@/lib/runtime";
import {gameTarget} from "./game-transport.mjs";
import {usingAccess} from "./access-session";
const localStage=()=>!usingAccess()&&stageEnabled();
export const adminBackendConfigured=()=>Boolean((setting("ARCANA_ADMIN_TOKEN")?.length??0)>=32 && (gameBinding()||(!isCloudflare||setting("ARCANA_ADMIN_ALLOWED_ORIGIN"))&&setting("ARCANA_ADMIN_API_URL")));
async function sendGame(path:string,init:RequestInit={},authenticated=false){
 const binding=gameBinding();
 const target=gameTarget(path,binding,setting("ARCANA_ADMIN_API_URL"),setting("ARCANA_ADMIN_ALLOWED_ORIGIN"),localStage());
 const headers=new Headers();
 if(authenticated){
  const token=setting("ARCANA_ADMIN_TOKEN"), input=new Headers(init.headers), actor=input.get("X-Admin-Actor");
  if(!token || token.length<32 || !actor || [setting("STAGING_CONTROL_TOKEN"),setting("PRODUCTION_CONTROL_TOKEN")].includes(token))throw Error("API não configurada");
  headers.set("Authorization","Bearer "+token);headers.set("X-Admin-Actor",actor);
  const contentType=input.get("Content-Type");if(contentType)headers.set("Content-Type",contentType);
 }
 return target.fetcher(new Request(target.url,{method:init.method||"GET",body:init.body,headers,redirect:"error",cache:"no-store",signal:AbortSignal.timeout(6000)}));
}
export async function adminFetch(path:string,init:RequestInit={}):Promise<Response>{
 if(!path.startsWith("/internal/admin/"))throw Error("Endpoint inválido");
 return sendGame(path,init,true);
}
export async function healthFetch():Promise<Response>{return sendGame("/health");}
