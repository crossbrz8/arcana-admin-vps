"use client";
import {useEffect,useState} from "react";
import {Button} from "@/components/ui/button";
import {Input} from "@/components/ui/input";
import {Badge} from "@/components/ui/badge";
import {Card} from "@/components/ui/card";
import {ShieldCheck,Send} from "lucide-react";
import type {Player} from "@/lib/admin-data";
type Character={spirit:string;level:number;exp:number;tier:number;look:Record<string,unknown>;outfit:string;stats:Record<string,unknown>;equipment:Record<string,unknown>;seals:Record<string,unknown>;spells:string[];trial:unknown};
type Detail=Player&{inventory:Record<string,number>;storage:Record<string,number>;quests:Record<string,unknown>;characters:Character[];suspension:{until:number;reason:string}|null};
type Op="announce"|"grant_item"|"adjust_zeny"|"kick"|"suspend"|"unsuspend";
const label:Record<Op,string>={announce:"Enviar anúncio global",grant_item:"Conceder item",adjust_zeny:"Ajustar zeny",kick:"Desconectar jogador",suspend:"Suspender acesso",unsuspend:"Remover suspensão"};
function display(value:unknown){return value===null?"—":typeof value==="object"?JSON.stringify(value):String(value);}
function DataList({title,data}:{title:string;data:Record<string,unknown>}){return <details className="data-detail"><summary>{title} <span>{Object.keys(data).length}</span></summary><div className="data-items">{Object.entries(data).map(([key,value])=><div key={key}><span>{key}</span><b>{display(value)}</b></div>)}{!Object.keys(data).length&&<p>Sem registros.</p>}</div></details>}
function CommandForm({player,catalog,onChange,world=false}:{player?:Player;catalog:string[];onChange:()=>void;world?:boolean}){
 const [op,setOp]=useState<Op>(world?"announce":"grant_item"),[reason,setReason]=useState(""),[amount,setAmount]=useState("1"),[item,setItem]=useState(catalog[0]??""),[hours,setHours]=useState("1"),[message,setMessage]=useState(""),[review,setReview]=useState(false),[busy,setBusy]=useState(false),[feedback,setFeedback]=useState(""),[requestId,setRequestId]=useState("");
 const changed=()=>{setReview(false);setFeedback("");setRequestId("");};
 const valid=reason.trim().length>=6&&(op==="grant_item"?!!item&&Number.isInteger(Number(amount))&&Number(amount)>=1&&Number(amount)<=100:op==="adjust_zeny"?Number.isInteger(Number(amount))&&Number(amount)!==0&&Math.abs(Number(amount))<=100000:op==="suspend"?Number.isInteger(Number(hours))&&Number(hours)>=1&&Number(hours)<=168:op==="announce"?message.trim().length>0:true);
 async function submit(){if(!valid||!review||busy)return;setBusy(true);const id=requestId||crypto.randomUUID();setRequestId(id);try{
 const body={requestId:id,action:op,reason,ref:player?.id,...(op==="announce"?{message}:op==="grant_item"?{item,amount:Number(amount)}:op==="adjust_zeny"?{amount:Number(amount)}:op==="suspend"?{hours:Number(hours)}:{})};
 const res=await fetch("/api/admin/command",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});const out=await res.json();
 if(!res.ok)throw Error(out.error||"Operação recusada");
 setFeedback("✓ Comando aplicado e registrado"+(out.after!==undefined?" · saldo/quantidade: "+out.after:out.delivered!==undefined?" · "+out.delivered+" jogadores alcançados":""));setReview(false);setReason("");setRequestId("");onChange();
 }catch(e){setFeedback("Não aplicado ou resposta incerta: "+(e instanceof Error?e.message:"Falha de conexão")+". Uma nova tentativa sem editar reutiliza o mesmo ID.");}finally{setBusy(false);}}
 return <section className="command-form"><div className="panel-head"><div><h2>{world?"Anúncio do servidor":"Operações administrativas"}</h2><p>Comandos com validação, motivo e auditoria.</p></div><ShieldCheck size={20}/></div>
 {!world&&<label>Ação<select aria-label="Ação" value={op} disabled={busy} onChange={e=>{setOp(e.target.value as Op);changed()}}>{(["grant_item","adjust_zeny","kick","suspend","unsuspend"] as Op[]).map(v=><option value={v} key={v}>{label[v]}</option>)}</select></label>}
 {op==="grant_item"&&<label>Item<select aria-label="Item" value={item} disabled={busy} onChange={e=>{setItem(e.target.value);changed()}}><option value="">Selecione</option>{catalog.map(v=><option value={v} key={v}>{v}</option>)}</select></label>}
 {(op==="grant_item"||op==="adjust_zeny")&&<label>{op==="grant_item"?"Quantidade (1–100)":"Variação do saldo (negativa para retirar)"}<Input type="number" value={amount} min={op==="grant_item"?1:-100000} max={op==="grant_item"?100:100000} disabled={busy} onChange={e=>{setAmount(e.target.value);changed()}}/></label>}
 {op==="suspend"&&<label>Duração em horas (1–168)<Input type="number" value={hours} min={1} max={168} disabled={busy} onChange={e=>{setHours(e.target.value);changed()}}/></label>}
 {op==="announce"&&<label>Mensagem para os jogadores<Input placeholder="Ex.: Evento começa em 10 minutos" maxLength={160} value={message} disabled={busy} onChange={e=>{setMessage(e.target.value);changed()}}/></label>}
 <label>Justificativa (obrigatória)<Input placeholder="Motivo para a trilha de auditoria" maxLength={200} value={reason} disabled={busy} onChange={e=>{setReason(e.target.value);changed()}}/></label>
 {review?<div className="command-review"><b>Confirmar {label[op].toLowerCase()}?</b><p>{player?"Conta: "+player.name:"Todos os jogadores online"} {op==="grant_item"?" · "+amount+" × "+item:op==="adjust_zeny"?" · "+amount+" zeny":op==="suspend"?" · "+hours+" hora(s)":op==="announce"?" · "+message:""}</p><Button type="button" onClick={submit} disabled={busy||!valid}>{busy?"Processando…":"Confirmar e aplicar"}</Button><Button type="button" variant="ghost" onClick={()=>setReview(false)} disabled={busy}>Voltar</Button></div>:<Button type="button" disabled={!valid||busy} onClick={()=>setReview(true)}><Send size={15}/> Revisar comando</Button>}
 {feedback&&<p role="status" className="command-feedback">{feedback}</p>}</section>
}
export function PlayerDetail({player,catalog,onChange}:{player:Player;catalog:string[];onChange:()=>void}){
 const [detail,setDetail]=useState<Detail|null>(null),[error,setError]=useState(""),[revision,setRevision]=useState(0);
 useEffect(()=>{const abort=new AbortController();fetch("/api/admin/player?ref="+encodeURIComponent(player.id),{signal:abort.signal,cache:"no-store"}).then(async res=>{if(!res.ok)throw Error("Não foi possível obter os detalhes.");setDetail(await res.json());setError("");}).catch(e=>{if(e.name!=="AbortError")setError(e.message);});return()=>abort.abort();},[player.id,revision]);
 function update(){setRevision(v=>v+1);onChange();}
 return <div className="player-full-details">{error?<p role="alert">{error}</p>:!detail?<p>Carregando dados do personagem…</p>:<><Badge variant="outline">{detail.suspended?"Conta suspensa":"Conta regular"}</Badge><p className="live-balance">Saldo confirmado: <b>{detail.zeny.toLocaleString("pt-BR")} zeny</b></p>{detail.suspension&&<p>Suspenso até {new Date(detail.suspension.until).toLocaleString("pt-BR")} · {detail.suspension.reason}</p>}<DataList title="Inventário" data={detail.inventory}/><DataList title="Armazém" data={detail.storage}/><DataList title="Missões" data={detail.quests}/><h3>Personagens ({detail.characters.length})</h3>{detail.characters.map((c,i)=><details className="data-detail" key={i}><summary>{c.spirit} · Nível {c.level} · Classe {c.tier+1}</summary><div className="data-items"><p>Skin: {c.outfit}</p><DataList title="Aparência" data={c.look}/><DataList title="Atributos" data={c.stats}/><DataList title="Equipamentos" data={c.equipment}/><DataList title="Selos" data={c.seals}/><DataList title="Habilidades" data={Object.fromEntries(c.spells.map(x=>[x,"Aprendida"]))}/></div></details>)}<CommandForm player={detail} catalog={catalog} onChange={update}/></>}</div>
}
export function AnnouncementForm({onChange}:{onChange:()=>void}){return <Card className="panel announce-card"><CommandForm world catalog={[]} onChange={onChange}/></Card>}
