"use client";
import {useState,useRef} from "react";
import {ShieldCheck,Send} from "lucide-react";
import {Button} from "@/components/ui/button";
import {Input} from "@/components/ui/input";
import {useResource} from "./ops-resource";
import type {Detail} from "./control-forms";
import type {PlayableCapabilities} from "./playable-controls";

const labels={grant_item:"Conceder item",adjust_runar:"Ajustar RUNAR",adjust_arcana:"Ajustar ARCANA",grant_seal:"Conceder selo",socket_seal:"Encaixar selo",unsocket_seal:"Retirar selo",inscribe_rune:"Inscrever runa de forja",remove_rune:"Remover runa de forja",open_report:"Registrar denúncia",triage_report:"Revisar denúncia",kick:"Desconectar jogador",suspend:"Suspender acesso (temporário)",ban_permanent:"Banir permanentemente",unsuspend:"Remover suspensão / banimento"} as const;
type Action=keyof typeof labels;
const categories={harassment:"Assédio",cheating:"Trapaça",spam:"Spam",inappropriate_name:"Nome inapropriado",other:"Outro motivo"} as const;
const states={open:"Aberta",reviewing:"Em análise",resolved:"Resolvida",dismissed:"Arquivada"} as const;
type ReportState=keyof typeof states;
type Reports={entries:{id:string;category?:string;status:ReportState}[];offset:number;hasMore:boolean;available?:boolean};
type Payload=Record<string,string|number|string[]>;
type Choice={value:string;label:string};
const opt=(value:string,label=value):Choice=>({value,label});
function Select({label,value,options,change,disabled=false}:{label:string;value:string;options:Choice[];change:(v:string)=>void;disabled?:boolean}){
 return <label>{label}<select aria-label={label} value={value} disabled={disabled} onChange={e=>change(e.target.value)}>{!options.length&&<option value="">Nenhuma opção disponível</option>}{options.map(x=><option key={x.value} value={x.value}>{x.label}</option>)}</select></label>;
}
const pick=(value:string,options:Choice[])=>options.some(x=>x.value===value)?value:options[0]?.value??"";
export function PlayableCommandForm({detail,config,revision,onChange,accountRef}:{accountRef:string;detail:Detail;config:PlayableCapabilities;revision:number;onChange:()=>void}){
 const env=config.environment==="production"?"production":"staging",prod=env==="production",owner=config.role==="owner",mod=owner||config.role==="moderator";
 const ready=detail.saveStatus==="ready"&&detail.economySchema==="wallet-v2",f=config.capabilities,p=detail.capabilities;
 const canItem=owner&&ready&&f.grantItem===true&&p?.grantItem===true,canRunar=owner&&ready&&f.adjustRunar===true&&p?.adjustRunar===true,canArcana=owner&&ready&&f.adjustArcana===true&&p?.adjustArcana===true;
 const canSeal=owner&&ready&&f.manageSeals===true&&p?.manageSeals===true,canRune=owner&&ready&&f.manageRunes===true&&p?.manageRunes===true;
 const canReport=mod&&f.manageReports===true&&p?.manageReports===true;
 const choices=(Object.keys(labels) as Action[]).filter(a=>({grant_item:canItem,adjust_runar:canRunar,adjust_arcana:canArcana,grant_seal:canSeal,socket_seal:canSeal,unsocket_seal:canSeal,inscribe_rune:canRune,remove_rune:canRune,open_report:canReport,triage_report:canReport,kick:mod,suspend:mod&&!detail.suspension?.permanent,ban_permanent:owner&&f.permanentBan===true&&!detail.suspension?.permanent,unsuspend:mod&&detail.suspended&&(!detail.suspension?.permanent||owner)})[a]);
 const [sel,setSel]=useState<Action>("grant_item"),[itemRaw,setItem]=useState(""),[spRaw,setSp]=useState(""),[gearRaw,setGear]=useState(""),[slotRaw,setSlot]=useState(""),[amount,setAmount]=useState("1"),[reason,setReason]=useState(""),[hours,setHours]=useState("1"),[cat,setCat]=useState("other"),[reportRaw,setReport]=useState(""),[statusRaw,setStatus]=useState(""),[offset,setOffset]=useState(0),[typed,setTyped]=useState(""),[feedback,setFeedback]=useState(""),[busy,setBusy]=useState(false);
 const [review,setReview]=useState<{body:Payload;signature:string;id:string;summary:string[]}|null>(null);
 const inflight=useRef(false),a=choices.includes(sel)?sel:choices[0],ref=accountRef;
 const reports=useResource<Reports>(a==="triage_report"?"/api/admin/playable-control?"+new URLSearchParams({op:"history",environment:env,ref,kind:"reports",offset:String(offset)}):null,revision)?.data;
 function change<T,>(setter:(s:T)=>void,value:T){if(inflight.current)return;setter(value);setReview(null);setTyped("");setFeedback("");}
 const seal=a==="socket_seal"||a==="unsocket_seal",rune=a==="inscribe_rune"||a==="remove_rune",gearAction=seal||rune;
 const chars=detail.characters.filter(c=>(seal?c.sealGear:c.runeGear)?.length),charChoices=chars.map(c=>opt(c.spirit,c.spirit+(c.active?" · ativo":"")));
 const spirit=pick(spRaw,charChoices),char=chars.find(v=>v.spirit===spirit);
 const gearChoices=(seal?char?.sealGear:char?.runeGear)?.map(g=>opt(g.gear,g.gear+" · "+g.slot))??[],gear=pick(gearRaw,gearChoices);
 const sg=char?.sealGear?.find(v=>v.gear===gear),rg=char?.runeGear?.find(v=>v.gear===gear);
 const catalog=config.sealCatalog??[],seals=sg?.seals??[],runes=rg?.runes??[];
 const items=(a==="grant_item"?config.catalog:a==="grant_seal"?catalog.map(s=>s.id):a==="socket_seal"?catalog.filter(s=>sg&&(s.slot===sg.slot||(s.slot==="accessory"&&/^accessory[0-9]+$/.test(sg.slot)))&&(detail.inventory[s.id]??0)>0&&seals.length<sg.sockets&&(!s.unique||!seals.includes(s.id))).map(s=>s.id):a==="unsocket_seal"?seals:a==="inscribe_rune"?(config.runeCatalog??[]).filter(v=>!runes.includes(v)):a==="remove_rune"?runes:[]).filter((v,i,arr)=>arr.indexOf(v)===i).map(v=>opt(v));
 const item=pick(itemRaw,items),slots=[...(rg&&runes.length<rg.capacity?[opt("add","Usar espaço livre")]:[]),...runes.map((r,i)=>opt(String(i),"Substituir "+r+" (espaço "+(i+1)+")"))],slot=pick(slotRaw,slots);
 const records=reports?.offset===offset&&reports.available!==false?reports.entries.filter(e=>typeof e.id==="string"&&Object.hasOwn(states,e.status)):[];
 const report=pick(reportRaw,records.map(e=>opt(e.id))),record=records.find(e=>e.id===report);
 const statuses=(Object.entries(states) as [ReportState,string][]).filter(([k])=>k!==record?.status&&(!record||!(["resolved","dismissed"] as string[]).includes(record.status)||k==="reviewing")).map(([k,v])=>opt(k,v)),status=pick(statusRaw,statuses) as ReportState;
 const qty=Number(amount),time=Number(hours),usesAmount=["grant_item","grant_seal","adjust_runar","adjust_arcana"].includes(a),max=a==="grant_item"?100:a==="grant_seal"?10:!prod?999999999:a==="adjust_arcana"?1000:100000,min=a==="grant_item"||a==="grant_seal"?1:-max;
 const itemAction=a==="grant_item"||a==="grant_seal"||gearAction;
 let draft:Payload={action:a,ref,reason:reason.trim()};const summary:string[]=[];
 if(usesAmount){draft={...draft,amount:qty};summary.push(a==="adjust_arcana"||a==="adjust_runar"?(qty>0?"+":"")+qty+" "+(a==="adjust_arcana"?"ARCANA":"RUNAR"):"Quantidade: "+qty);}
 if(itemAction){if(rune)draft.rune=item;else draft.item=item;summary.push(item);}
 if(gearAction){Object.assign(draft,{spirit,gear});summary.push("Personagem: "+spirit,"Equipamento: "+gear);if(seal)draft.expectedSeals=[...seals];else draft.expectedRunes=[...runes];if(rune)summary.push("Runas compartilhadas por tipo de equipamento na conta.");if(a==="inscribe_rune"&&slot!=="add"){draft.index=Number(slot);summary.push(slots.find(v=>v.value===slot)?.label??"");}}
 if(a==="suspend"){draft.hours=time;summary.push(time+" hora(s)");}
 if(a==="ban_permanent")summary.push("Sem expiração.");
 if(a==="open_report"){draft.category=cat;summary.push(categories[cat as keyof typeof categories]);}
 if(a==="triage_report"&&record){Object.assign(draft,{reportId:report,expectedStatus:record.status,status});summary.push("Denúncia: "+report,states[record.status]+" → "+states[status]);}
 // Opaque references are periodically re-issued; keep the exact reviewed reference for a retry.
 const signature=JSON.stringify({...draft,ref:detail.accountKey,env}),valid=Boolean(a)&&reason.trim().length>=6&&!!detail.accountKey&&(!usesAmount||(Number.isSafeInteger(qty)&&qty!==0&&qty>=min&&qty<=max))&&(!itemAction||!!item)&&(!gearAction||!!gear&&!!spirit)&&(!(a==="inscribe_rune")||!!slot)&&(!(a==="suspend")||Number.isSafeInteger(time)&&time>=1&&time<=168)&&(!(a==="triage_report")||record&&!!status&&status!==record.status);
 const visibleReview=review&&review.signature===signature?review:null;
 async function submit(){if(!visibleReview||!valid||inflight.current||(prod&&typed!=="OFICIAL "+detail.accountKey))return;inflight.current=true;setBusy(true);
 try{const headers:Record<string,string>={"Content-Type":"application/json"};if(prod){headers["X-Arcana-Confirm-Environment"]="production";headers["X-Arcana-Confirm-Target"]=String(visibleReview.body.ref);}
 const r=await fetch("/api/admin/playable-control?environment="+env,{method:"POST",headers,body:JSON.stringify({...visibleReview.body,requestId:visibleReview.id})});const out=await r.json();if(!r.ok||out.ok!==true)throw Error(out.error||"O servidor não confirmou a ação.");
 setFeedback("Comando aplicado e registrado.");setReview(null);setReason("");setTyped("");onChange();}
 catch(e){setFeedback("Não aplicado ou resposta incerta: "+(e instanceof Error?e.message:"Falha de conexão")+". Tente novamente sem editar para reutilizar o mesmo ID.");}
 finally{inflight.current=false;setBusy(false);}}
 if(config.readOnly===true||(prod&&config.readOnly!==false))return <section className="command-form"><ShieldCheck size={20}/><h2>Somente leitura</h2><p>Este servidor não autorizou alterações. Perfil, inventário e histórico continuam disponíveis.</p></section>;
 return <section className="command-form"><div className="panel-head"><div><h2>Operações administrativas</h2><p>{prod?"Servidor oficial · dados reais":"Servidor de homologação"} · alterações auditadas.</p></div><ShieldCheck size={20}/></div>
 <Select label="Ação" value={a??""} options={choices.map(x=>opt(x,labels[x]))} disabled={busy} change={v=>{change(setSel,v as Action);setItem("");setGear("");setSlot("");setAmount("1");setReport("");setOffset(0);}}/>
 {gearAction&&<><Select label="Personagem" value={spirit} options={charChoices} change={v=>{change(setSp,v);setGear("");setItem("");}} disabled={busy}/><Select label="Equipamento" value={gear} options={gearChoices} change={v=>{change(setGear,v);setItem("");}} disabled={busy}/></>}
 {itemAction&&<Select label={rune?"Runa":a==="grant_item"?"Item":"Selo"} value={item} options={items} change={v=>change(setItem,v)} disabled={busy}/>}
 {a==="inscribe_rune"&&<Select label="Espaço da runa" value={slot} options={slots} change={v=>change(setSlot,v)} disabled={busy}/>}
 {rune&&<p className="lc-muted">Runas de forja persistentes, compartilhadas entre personagens que usam este equipamento. Não são runas temporárias de combate.</p>}
 {itemAction&&!items.length&&<p className="lc-muted">Nenhuma opção elegível neste equipamento ou inventário.</p>}
 {usesAmount&&<label>{a==="grant_item"||a==="grant_seal"?"Quantidade (1–"+max+")":"Variação do saldo (negativa para retirar)"}<Input type="number" value={amount} min={min} max={max} disabled={busy} onChange={e=>change(setAmount,e.target.value)}/></label>}
 {a==="suspend"&&<label>Duração em horas (1-168)<Input type="number" value={hours} min="1" max="168" disabled={busy} onChange={e=>change(setHours,e.target.value)}/></label>}
 {a==="open_report"&&<Select label="Categoria da denúncia" value={cat} options={Object.entries(categories).map(([k,v])=>opt(k,v))} change={v=>change(setCat,v)} disabled={busy}/>}
 {a==="triage_report"&&<><Select label="Denúncia" value={report} options={records.map(e=>opt(e.id,e.id+" · "+states[e.status]))} change={v=>change(setReport,v)} disabled={busy}/><div className="pagination"><Button variant="outline" disabled={busy||!offset} onClick={()=>change(setOffset,Math.max(0,offset-50))}>Anteriores</Button><Button variant="outline" disabled={busy||!reports?.hasMore} onClick={()=>change(setOffset,offset+50)}>Próximas denúncias</Button></div><Select label="Novo estado da denúncia" value={status} options={record?statuses:[]} change={v=>change(setStatus,v)} disabled={busy}/></>}
 <label>Justificativa (obrigatória)<Input maxLength={200} placeholder="Motivo para a trilha de auditoria" value={reason} disabled={busy} onChange={e=>change(setReason,e.target.value)}/></label>
 {visibleReview?<div className="command-review"><b>Confirmar {labels[a].toLowerCase()}?</b><p>Conta: {detail.name} ({detail.accountKey})</p>{visibleReview.summary.map((s,i)=><p key={i}>{s}</p>)}<p><strong>{prod?"Servidor: OFICIAL":"Servidor: teste jogável"}</strong> · Motivo: {visibleReview.body.reason}</p>
 {prod&&<label>Para confirmar, digite OFICIAL {detail.accountKey}<Input autoComplete="off" value={typed} disabled={busy} onChange={e=>setTyped(e.target.value)}/></label>}
 <Button type="button" onClick={submit} disabled={busy||!valid||(prod&&typed!=="OFICIAL "+detail.accountKey)}>{busy?"Processando…":"Confirmar e aplicar"}</Button><Button type="button" variant="ghost" onClick={()=>change(setReview,null)} disabled={busy}>Voltar</Button></div>:<Button type="button" disabled={!valid||busy} onClick={()=>{setReview({body:draft,id:crypto.randomUUID(),signature,summary});setTyped("");setFeedback("");}}><Send size={15}/> Revisar comando</Button>}
 {feedback&&<p role="status" className="command-feedback">{feedback}</p>}
 {owner&&(!canArcana||!canSeal||!canRune)&&<p className="lc-muted">Somente leitura ou indisponível para esta conta: {[!canArcana&&"ARCANA",!canSeal&&"selos",!canRune&&"runas de forja"].filter(Boolean).join(", ")}. O servidor precisa autorizar a operação.</p>}
 {!canReport&&<p className="lc-muted">Denúncias: consulta ao histórico, sem permissão de triagem.</p>}</section>;
}
