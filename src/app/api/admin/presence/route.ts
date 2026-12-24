import {operator,reply} from "@/lib/liveops-proxy";
import {presenceBinding,setting} from "@/lib/runtime";
import {fetchWorldPresence} from "@/lib/world-presence.mjs";
export const dynamic="force-dynamic";
export async function GET(){
 const admin=await operator("analytics");if(!admin)return reply({error:"Forbidden"},403);
 const stageToken=setting("STAGING_PRESENCE_TOKEN"),prodToken=setting("PRODUCTION_PRESENCE_TOKEN");
 // A shared credential defeats the environment separation. Reject both in that configuration.
 const distinct=!stageToken||!prodToken||stageToken!==prodToken;
 const reserved=[setting("PRODUCTION_CONTROL_TOKEN"),setting("STAGING_CONTROL_TOKEN"),setting("ARCANA_ADMIN_TOKEN"),setting("STAGING_BETA_ADMIN_TOKEN"),setting("ADMIN_SESSION_SECRET"),setting("ADMIN_GOOGLE_CLIENT_SECRET")];
 const scoped=(token:string|undefined)=>distinct&&token&&!reserved.includes(token)?token:undefined;
 const [staging,production]=await Promise.all([
  fetchWorldPresence("staging",presenceBinding("staging"),scoped(stageToken)),
  fetchWorldPresence("production",presenceBinding("production"),scoped(prodToken)),
 ]);
 return reply({staging,production});
}
