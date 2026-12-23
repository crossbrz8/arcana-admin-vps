"use client";
import {useEffect,useState} from "react";
import {Users,Radio} from "lucide-react";
import {Card} from "@/components/ui/card";
import {Badge} from "@/components/ui/badge";
type Environment="staging"|"production";
type Presence={environment:Environment;state:"live"|"unavailable";online:number|null;capacity:number|null;observedAt:string|null};
type Data={staging:Presence;production:Presence};
const labels:Record<Environment,string>={staging:"Homologa\u00e7\u00e3o",production:"Jogo oficial"};
const captions:Record<Environment,string>={staging:"Servidor de teste jog\u00e1vel",production:"Produ\u00e7\u00e3o"};
const n=(v:number)=>v.toLocaleString("pt-BR");
export function WorldPresence({revision=0}:{revision?:number}){
 const [data,setData]=useState<Data|null>(null),[failed,setFailed]=useState(false);
 useEffect(()=>{
  let alive=true,inFlight=false;const abort=new AbortController();
  async function load(){
   if(!alive||inFlight||document.visibilityState==="hidden")return;inFlight=true;
   try{const r=await fetch("/api/admin/presence",{cache:"no-store",signal:AbortSignal.any([abort.signal,AbortSignal.timeout(7500)])});if(!r.ok)throw Error("unavailable");
    const next=await r.json() as Data;if(!next.staging||!next.production)throw Error("invalid");
    if(alive){setData(next);setFailed(false);}
   }catch{if(alive){setData(null);setFailed(true);}}finally{inFlight=false;}
  }
  const visible=()=>{if(document.visibilityState==="visible"){setData(null);setFailed(false);void load();}};
  const timer=setInterval(()=>void load(),10000);
  document.addEventListener("visibilitychange",visible);void load();
  return ()=>{alive=false;abort.abort();clearInterval(timer);document.removeEventListener("visibilitychange",visible);};
 },[revision]);
 return <section className="ops-section" aria-label="Jogadores online por ambiente">
  <div className="panel-head"><div><h2>Jogadores online por ambiente</h2><p>Contagem da sala de jogo real, independente do QA administrativo.</p></div><Badge variant="outline"><Radio size={13}/> 10s</Badge></div>
  <div className="metrics-grid two">
   {(["staging","production"] as const).map(env=>{
    const state=data?.[env];const live=state?.state==="live"&&state.online!==null&&state.capacity!==null;
    return <Card key={env} className="metric-card" aria-label={labels[env]}>
     <div className="metric-head"><span>{labels[env]}</span><Users size={17}/></div>
     <div className="metric-value">{live?n(state.online!):"\u2014"}{live&&<small> / {n(state.capacity!)}</small>}</div>
     <div className="metric-caption">{captions[env]}</div>
     <Badge variant="outline" className={live?"status-online":"status-offline"}>{live?"Atualizado":state||failed?"Indispon\u00edvel":"Consultando"}</Badge>
     {live&&state.observedAt?<small className="cell-sub">Verificado {new Date(state.observedAt).toLocaleTimeString("pt-BR")}</small>:<small className="cell-sub">Sem contagem confirmada</small>}
    </Card>;
   })}
  </div>
 </section>;
}
