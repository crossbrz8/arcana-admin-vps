"use client";
import {useEffect,useState} from "react";
import {Card} from "@/components/ui/card";
import {Button} from "@/components/ui/button";
import {Radio,RotateCw} from "lucide-react";
export function useResource<T>(endpoint:string|null,revision:number){
 const [snapshot,setSnapshot]=useState<{endpoint:string;data?:T;error?:string}>();
 useEffect(()=>{if(!endpoint)return;let active=true,busy=false;const ctrl=new AbortController();
 async function load(){if(!endpoint||busy)return;busy=true;
 try{const r=await fetch(endpoint,{cache:"no-store",signal:ctrl.signal});const payload=await r.json();
 if(!r.ok)throw Error(payload.error||"Consulta indisponível.");if(active)setSnapshot({endpoint,data:payload as T});}
 catch(e){if(active)setSnapshot({endpoint,error:e instanceof Error?e.message:"Falha na comunicação."});}
 finally{busy=false;}}
 void load();const timer=setInterval(()=>{if(document.visibilityState==="visible")void load();},15000);
 return()=>{active=false;ctrl.abort();clearInterval(timer);};},[endpoint,revision]);
 return endpoint&&snapshot?.endpoint===endpoint?snapshot:undefined;
}
export function Signal({message="Aguardando dados do servidor…",retry}:{message?:string;retry?:()=>void}){
 return <Card className="panel lc-state" role="status"><Radio size={22}/><strong>{message}</strong>{retry&&<Button variant="outline" onClick={retry}><RotateCw size={14}/> Tentar novamente</Button>}</Card>;
}
export const num=(v:number)=>v.toLocaleString("pt-BR");
export const when=(v:string|number)=>new Date(v).toLocaleString("pt-BR",{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"});
