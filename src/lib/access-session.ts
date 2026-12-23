import "server-only";
import {accessConfigured,secureOrigin,verifiedAccessEmail} from "./access.mjs";
import {googleConfig,googleSession} from "./google-admin.mjs";
import {sessionRegistry} from "./admin-sessions.mjs";
import {isCloudflare,setting,sessionNamespace} from "@/lib/runtime";
import {resolveRole} from "./roles";
// The private browser deployment never falls back to native Better Auth.
export const usingAccess=()=>isCloudflare||setting("ARCANA_AUTH_MODE")==="access";
export const privateAuthMode=():string|undefined=>isCloudflare?setting("ADMIN_EDGE_AUTH_MODE"):usingAccess()?"access":undefined;
export function adminOrigin():string|null {
 if(usingAccess())return secureOrigin(setting("ADMIN_PUBLIC_ORIGIN"));
 try{return new URL(setting("BETTER_AUTH_URL")||"").origin;}catch{return null;}
}
export const privateConfigured=()=>privateAuthMode()==="google"?Boolean(googleConfig(setting)&&sessionRegistry(sessionNamespace())):
 privateAuthMode()==="access"&&accessConfigured(setting("CF_ACCESS_TEAM_DOMAIN"),setting("CF_ACCESS_AUD"),setting("ADMIN_PUBLIC_ORIGIN"))&&Boolean(setting("ADMIN_ROLE_MAP_JSON"));
export async function accessAdmin(headers:Headers){
 if(!privateConfigured())return null;
 const email=privateAuthMode()==="google"?(await googleSession(headers,googleConfig(setting),sessionRegistry(sessionNamespace())))?.email:
  await verifiedAccessEmail(headers.get("Cf-Access-Jwt-Assertion"),setting("CF_ACCESS_TEAM_DOMAIN"),setting("CF_ACCESS_AUD"));
 if(!email)return null;
 const role=resolveRole(email,setting("ADMIN_ROLE_MAP_JSON"));
 return role?{name:email.split("@")[0],email,role}:null;
}
