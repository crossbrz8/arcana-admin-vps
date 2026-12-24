import {operator,reply} from "@/lib/liveops-proxy";
import {directoryBinding,setting} from "@/lib/runtime";
import {fetchPlayerDirectory,parsePlayerDirectoryQuery} from "@/lib/player-directory.mjs";
export const dynamic="force-dynamic";
export async function GET(request:Request){
 const actor=await operator("players");
 if(!actor||!["owner","moderator"].includes(actor.role))return reply({error:"Forbidden"},403);
 const query=parsePlayerDirectoryQuery(new URL(request.url));if(!query)return reply({error:"Consulta inv\u00e1lida."},400);
 const staging=setting("STAGING_DIRECTORY_TOKEN"),production=setting("PRODUCTION_DIRECTORY_TOKEN");
 const selected=query.environment==="staging"?staging:production;
 const reserved=[setting("PRODUCTION_CONTROL_TOKEN"),setting("STAGING_CONTROL_TOKEN"),setting("ARCANA_ADMIN_TOKEN"),setting("STAGING_BETA_ADMIN_TOKEN"),setting("STAGING_PRESENCE_TOKEN"),setting("PRODUCTION_PRESENCE_TOKEN"),setting("ADMIN_SESSION_SECRET"),setting("ADMIN_GOOGLE_CLIENT_SECRET")];
 const distinct=!staging||!production||staging!==production;
 const token=distinct&&selected&&!reserved.includes(selected)?selected:undefined;
 return reply(await fetchPlayerDirectory(query,directoryBinding(query.environment),token,actor.role));
}
