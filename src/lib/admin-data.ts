import "server-only";
import { z } from "zod";
import {stageEnabled} from "./auth";
import type {Role} from "./roles";
import {adminFetch} from "./admin-api";

export type Player = { id: string; balances?:Record<string,number>; capabilities?:{adjustRunar?:boolean;grantItem?:boolean}; economySchema?:string; accountKey?:string; suspended?:boolean; name: string; spirit: string; level: number; status: "online" | "offline" | "reconnecting" | "connected"; region: string; zeny: number; outfit: string; seals: number };
export type Log = { time: string; message: string; type: "info" | "success" | "warning"; actor?:string; action?:string; target?:string };
export type DashboardData = {
 mode: "preview" | "live" | "unconnected"; health: "online" | "offline" | "unknown"; latency: number | null;
 capabilities?:{adjustRunar?:boolean;grantItem?:boolean}; accounts: number | null; online: number | null; capacity: number | null; zeny: number | null;
 players: Player[]; currencies?:{id:string;label:string;total:number}[]; economySchema?:string; environment?:"staging"|"production"; catalog?:string[]; offset?:number; hasMore?:boolean; logs: Log[]; series: { time: string; players: number }[]; updatedAt: string;
};
const caps=z.object({adjustRunar:z.boolean().optional(),grantItem:z.boolean().optional()}).optional();
const schema = z.object({capabilities:caps,accounts:z.number().int().nonnegative(),online:z.number().int().nonnegative(),capacity:z.number().int().positive(),zeny:z.number().nonnegative(),players:z.array(z.object({id:z.string(),capabilities:caps,balances:z.record(z.string(),z.number()).optional(),economySchema:z.string().optional(),accountKey:z.string().optional(),suspended:z.boolean().optional(),name:z.string(),spirit:z.string(),level:z.number().int(),status:z.enum(["online","offline","reconnecting","connected"]),region:z.string(),zeny:z.number(),outfit:z.string(),seals:z.number().int()})),logs:z.array(z.object({time:z.string(),message:z.string(),type:z.enum(["info","success","warning"]),actor:z.string().optional(),action:z.string().optional(),target:z.string().optional()})).default([]),series:z.array(z.object({time:z.string(),players:z.number()})).default([]),currencies:z.array(z.object({id:z.string(),label:z.string(),total:z.number()})).optional(),economySchema:z.string().optional(),environment:z.enum(["staging","production"]).optional(),catalog:z.array(z.string()).default([]),offset:z.number().default(0),hasMore:z.boolean().default(false)});

export async function getHealth(): Promise<{health:DashboardData["health"];latency:number|null}> {
 const time = performance.now();
 try { const configured=process.env.ARCANA_ADMIN_API_URL;if(!configured)return {health:"unknown",latency:null};const host=new URL(configured);if(stageEnabled()?!["localhost","127.0.0.1"].includes(host.hostname)||host.protocol!=="http:":host.protocol!=="https:")return {health:"unknown",latency:null};const res=await fetch(host.origin+"/health",{cache:"no-store",redirect:"error",signal:AbortSignal.timeout(5000)}); return {health:res.ok?"online":"offline",latency:Math.round(performance.now()-time)}; }
 catch { return {health:"unknown",latency:null}; }
}
const demoPlayers: Player[] = [
 {id:"demo-1",name:"Aster",spirit:"Ignis",level:32,status:"online",region:"Campos de Aurelion",zeny:12480,outfit:"Manto do fogo",seals:4},
 {id:"demo-2",name:"Lunaris",spirit:"Nerea",level:21,status:"online",region:"Academia",zeny:8470,outfit:"Vestes de aprendiz",seals:2},
 {id:"demo-3",name:"Kael",spirit:"Ignis",level:18,status:"offline",region:"Câmara dos Espíritos",zeny:5920,outfit:"Armadura leve",seals:3},
 {id:"demo-4",name:"Mira",spirit:"Sem afinidade",level:8,status:"online",region:"Academia",zeny:1930,outfit:"Uniforme da academia",seals:0},
 {id:"demo-5",name:"Sylva",spirit:"Nerea",level:14,status:"offline",region:"Campos de Aurelion",zeny:3520,outfit:"Vestes místicas",seals:1},
];
export async function getDashboard(preview=false,offset=0,admin?:{email:string;role:Role}): Promise<DashboardData> {
 const health=await getHealth(), updatedAt=new Date().toISOString();
 const blank: DashboardData={ mode:"unconnected",...health,accounts:null,online:null,capacity:null,zeny:null,players:[],logs:[],series:[],updatedAt };
 if(preview) return {...blank,mode:"preview",accounts:148,online:17,capacity:24,zeny:284520,players:demoPlayers,logs:[
 {time:"Agora",message:"Aster entrou nos Campos de Aurelion.",type:"success"},
 {time:"Há 8 min",message:"Selo raro obtido em combate.",type:"info"},
 {time:"Há 24 min",message:"Instância da Câmara criada.",type:"info"},
 {time:"Há 42 min",message:"Limite de sessão atingido (exemplo).",type:"warning"}],series:[3,5,4,8,7,13,11,15,12,17,16,17].map((players,i)=>({time:String(i*2).padStart(2,"0")+":00",players}))};
 const url=process.env.ARCANA_ADMIN_API_URL, token=process.env.ARCANA_ADMIN_TOKEN;
 if(!url || !token || !admin) return blank;
 try {
  const res=await adminFetch("/internal/admin/overview?offset="+offset,{headers:{"X-Admin-Actor":admin.email}});
  if(!res.ok) throw Error("API unavailable");
  const raw=await res.json(); const aggregate=admin.role==="analyst";
  const safe=schema.parse({...raw,...(aggregate?{players:[],logs:[],catalog:[],hasMore:false}:admin.role==="support"?{logs:[],catalog:[]}:{} )});
  return {...blank,mode:"live",...safe};
 } catch {return blank;}
}
