import "server-only";
import {adminFetch} from "./admin-api";
import {getAdmin} from "./guard";
import {can,type Permission} from "./roles";
export const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store","Vary":"Cookie"}});
export async function operator(permission:Permission){const a=await getAdmin();return a&&can(a.role,permission)?a:null;}
export function isLocalOrigin(req:Request){try{return req.headers.get("origin")===new URL(process.env.BETTER_AUTH_URL!).origin&&req.headers.get("content-type")?.split(";")[0].trim().toLowerCase()==="application/json";}catch{return false;}}
const reasons:Record<number,string>={400:"Requisição inválida.",403:"Sem permissão para esta operação.",404:"Recurso não disponível neste backend.",409:"Conflito: atualize os dados antes de tentar novamente.",413:"Pedido muito grande.",429:"Muitas solicitações. Tente novamente em instantes."};
export async function backend(path:string,actor:string,init:RequestInit={}){
 const headers=new Headers(init.headers);headers.set("X-Admin-Actor",actor);
 const res=await adminFetch(path,{...init,headers});
 if(!res.ok){let message=reasons[res.status]??"Serviço temporariamente indisponível.";if(path==="/internal/admin/announcements"&&res.status===409){const payload=await res.json().catch(()=>null);if(payload?.error==="schedule_window_limit")message="Limite de cinco anúncios em uma janela de cinco minutos. Escolha outro horário.";}return {error:reply({error:message},res.status)};}
 return {data:await res.json() as unknown};
}