// No public panel: all data, pages, assets, and API requests are identity- and role-gated.
import handler from "vinext/server/fetch-handler";
import {accessConfigured,secureOrigin,verifiedAccessEmail} from "./lib/access.mjs";
import {googleConfig,googleSession,googleAuthRoute,loginRateStatus} from "./lib/google-admin.mjs";
import {sessionRegistry} from "./lib/admin-sessions.mjs";
export {AdminSessions} from "./lib/admin-sessions.mjs";
import {resolveRole} from "./lib/roles";
type Bindings=Record<string,unknown>;
const textSetting=(env:Bindings,key:string)=>typeof env[key]==="string"?env[key] as string:undefined;
function deny(status:number,message:string){return Response.json({error:message},{status,headers:{"Cache-Control":"private, no-store","X-Robots-Tag":"noindex, nofollow"}});}
const worker = {
 async fetch(request:Request,env:Bindings,ctx:Parameters<typeof handler.fetch>[2]){
  const get=(k:string)=>textSetting(env,k);
  const mode=get("ADMIN_EDGE_AUTH_MODE"),origin=get("ADMIN_PUBLIC_ORIGIN"),roles=get("ADMIN_ROLE_MAP_JSON");
  if(!roles||!secureOrigin(origin)||(mode!=="google"&&mode!=="access"))return deny(503,"private_access_not_configured");
  if(new URL(request.url).origin!==secureOrigin(origin))return deny(403,"forbidden_origin");
  let email:string|null|undefined;
  if(mode==="google"){
   const config=googleConfig(get),registry=sessionRegistry(env.ADMIN_SESSIONS);if(!config||!registry)return deny(503,"private_access_not_configured");
   if(["/auth/google/start","/auth/google/callback"].includes(new URL(request.url).pathname)){
    const budget=await loginRateStatus(request,env.OAUTH_IP_LIMIT,env.OAUTH_TOTAL_LIMIT);if(budget!==200)return deny(budget,budget===429?"rate_limited":"private_access_not_configured");
   }
   const auth=await googleAuthRoute(request,config,registry);if(auth)return auth;
   email=(await googleSession(request.headers,config,registry))?.email;
   if(!email&&request.method==="GET"&&["/","/admin"].includes(new URL(request.url).pathname))
    return new Response(null,{status:303,headers:{Location:"/login","Cache-Control":"private, no-store"}});
  }else{
   const issuer=get("CF_ACCESS_TEAM_DOMAIN"),aud=get("CF_ACCESS_AUD");
   if(!accessConfigured(issuer,aud,origin))return deny(503,"private_access_not_configured");
   email=await verifiedAccessEmail(request.headers.get("Cf-Access-Jwt-Assertion"),issuer,aud);
  }
  if(!email||!resolveRole(email,roles))return deny(403,"forbidden");
  // runWorkerFirst deliberately prevents the asset router from bypassing auth.
  // vinext does not serve generated static chunks itself when every request enters the Worker.
  const pathname=new URL(request.url).pathname,assets=env.ASSETS as {fetch?: (request:Request)=>Promise<Response>}|undefined;
  const staticAsset=pathname.startsWith("/_next/static/")&&["GET","HEAD"].includes(request.method);
  if(staticAsset&&!assets?.fetch)return deny(503,"private_assets_not_configured");
  const result=staticAsset?await assets!.fetch!(new Request(request.url,{method:request.method,redirect:"error"})):await handler.fetch(request,env,ctx);
  const headers=new Headers(result.headers);headers.set("Cache-Control","private, no-store");headers.set("X-Robots-Tag","noindex, nofollow");
  return new Response(result.body,{status:result.status,statusText:result.statusText,headers});
 }
};
export default worker;
