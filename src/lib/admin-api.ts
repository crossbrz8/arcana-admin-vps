import "server-only";
import {stageEnabled} from "./auth";
export async function adminFetch(path:string,init?:RequestInit):Promise<Response>{
 const raw=process.env.ARCANA_ADMIN_API_URL, token=process.env.ARCANA_ADMIN_TOKEN;
 if(!raw||!token||token.length<32)throw Error("API não configurada");
 const base=new URL(raw), staging=stageEnabled();
 if(staging){if(base.protocol!=="http:"||!["localhost","127.0.0.1"].includes(base.hostname))throw Error("Ambiente inválido");}
 else if(base.protocol!=="https:")throw Error("HTTPS required");
 if(!path.startsWith("/internal/admin/"))throw Error("Endpoint inválido");
 const headers=new Headers(init?.headers);headers.set("Authorization","Bearer "+token);
 return fetch(new URL(path,base),{...init,headers,cache:"no-store",redirect:"error",signal:AbortSignal.timeout(6000)});
}
