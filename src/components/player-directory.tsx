"use client";
import {useEffect,useState,type FormEvent,type ReactNode} from "react";
import {Search,Users,RefreshCw} from "lucide-react";
import {Button} from "@/components/ui/button";
import {Input} from "@/components/ui/input";
import {Card} from "@/components/ui/card";
import {Badge} from "@/components/ui/badge";
import {Table,TableBody,TableCell,TableHead,TableHeader,TableRow} from "@/components/ui/table";
type Environment="staging"|"production";
type Scope=Environment|"qa";
type Status="online"|"offline"|"reconnecting"|"connected";
type Player={accountKey:string;name:string|null;characterState:"ready"|"no_character"|"unreadable";level:number|null;map:string|null;status:Status};
type Directory={environment:Environment;state:"live"|"unavailable";registeredTotal:number|null;total:number|null;pageSize:number;offset:number;hasMore:boolean;paginationLimited:boolean;observedAt:string|null;players:Player[]};
const statusNames:Record<Status,string>={online:"Online",offline:"Offline",reconnecting:"Reconectando",connected:"Conectado, sem jogar"};
const characterNames={ready:"Personagem criado",no_character:"Sem personagem",unreadable:"Save não legível"};
function labelMap(map:string|null){return map?({academy:"Academia",field:"Campos de Aurelion",chamber:"Câmara dos Espíritos"} as Record<string,string>)[map]??map:"—";}
const number=(value:number|null)=>value===null?"—":value.toLocaleString("pt-BR");
export function PlayerDirectory({qa,revision=0}:{qa:ReactNode;revision?:number}){
 const [scope,setScope]=useState<Scope>("staging"),[data,setData]=useState<Directory|null>(null),[error,setError]=useState(false),[offset,setOffset]=useState(0),[status,setStatus]=useState("all"),[draft,setDraft]=useState(""),[query,setQuery]=useState(""),[refresh,bump]=useState(0);
 useEffect(()=>{
  if(scope==="qa")return;const controller=new AbortController();let alive=true;
  const params=new URLSearchParams({environment:scope,offset:String(offset),status,q:query});
  void fetch("/api/admin/player-directory?"+params,{cache:"no-store",signal:AbortSignal.any([controller.signal,AbortSignal.timeout(7500)])}).then(async r=>{if(!r.ok)throw Error("unavailable");const value=await r.json() as Directory;if(value.environment!==scope)throw Error("mismatch");if(alive){setData(value);setError(false);}}).catch(()=>{if(alive){setData(null);setError(true);}});
  return ()=>{alive=false;controller.abort();};
 },[scope,offset,status,query,revision,refresh]);
 const select=(s:Scope)=>{if(scope===s)return;setData(null);setError(false);setOffset(0);setDraft("");setQuery("");setStatus("all");setScope(s);};
 const resetData=()=>{setData(null);setError(false);};
 const submit=(event:FormEvent)=>{event.preventDefault();if(query!==draft.trim()||offset!==0){resetData();setOffset(0);setQuery(draft.trim());}else{resetData();bump(v=>v+1);}};
 const live=data?.environment===scope&&data.state==="live",shown=live?data:null;
 return <section className="lc-stack" aria-label="Diretório de jogadores">
  <Card className="panel"><div className="panel-head"><div><h2>Jogadores por ambiente</h2><p>Contas cadastradas nos servidores jogáveis. QA administrativo separado.</p></div></div>
   <div className="flex flex-wrap gap-2" role="tablist" aria-label="Ambiente dos jogadores">
    {([["staging","Homologação"],["production","Oficial"],["qa","QA administrativo"]] as const).map(([id,label])=><Button key={id} role="tab" aria-selected={scope===id} variant={scope===id?"default":"outline"} onClick={()=>select(id)}>{label}</Button>)}
   </div>
  </Card>
  {scope==="qa"?<><div className="preview-notice">Contas e controles do ambiente QA. Não são os jogadores da homologação jogável nem do oficial.</div>{qa}</>:<>
   <div className="metrics-grid two"><Card className="metric-card"><div className="metric-head">Contas cadastradas <Users size={17}/></div><div className="metric-value">{number(shown?.registeredTotal??null)}</div><div className="metric-caption">{scope==="staging"?"Servidor de teste jogável":"Jogo oficial"}</div>{shown?.observedAt&&<small className="cell-sub">Verificado {new Date(shown.observedAt).toLocaleTimeString("pt-BR")}</small>}</Card><Card className="metric-card"><div className="metric-head">Resultados da consulta</div><div className="metric-value">{number(shown?.total??null)}</div><div className="metric-caption">Inclui contas sem personagem criado</div></Card></div>
   <Card className="panel"><div className="panel-head"><div><h2>Lista de contas</h2><p>Somente leitura. Atualize para conferir a situação mais recente.</p></div><Button variant="outline" size="icon" aria-label="Atualizar lista de jogadores" onClick={()=>{resetData();bump(v=>v+1);}}><RefreshCw size={16}/></Button></div>
    <form onSubmit={submit} className="flex flex-wrap items-end gap-2 mb-3"><label className="flex-1 min-w-36">Nome do personagem<Input maxLength={64} value={draft} onChange={e=>setDraft(e.target.value)} placeholder="Buscar por início do nome"/></label><Button type="submit" variant="outline"><Search size={15}/> Buscar</Button><label>Estado<select className="w-full min-h-9 block" value={status} onChange={e=>{resetData();setOffset(0);setStatus(e.target.value);}}><option value="all">Todos</option>{Object.entries(statusNames).map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label></form>
    {!shown?<div className="empty-state">{error||data?.state==="unavailable"?"Diretório indisponível neste ambiente. Nenhuma contagem confirmada.":"Consultando o servidor..."}</div>:shown.players.length?<div className="table-scroll"><Table><TableHeader><TableRow>{["Personagem / conta","Estado","Nível","Local"].map(h=><TableHead key={h}>{h}</TableHead>)}</TableRow></TableHeader><TableBody>{shown.players.map(p=><TableRow key={p.accountKey}><TableCell><b>{p.name??(p.characterState==="no_character"?"Sem personagem":"Conta "+p.accountKey.slice(0,8))}</b><small className="cell-sub">{p.accountKey}</small>{p.characterState!=="ready"&&<small className="cell-sub">{characterNames[p.characterState]}</small>}</TableCell><TableCell><Badge variant="outline" className={p.status==="online"?"status-online":"status-offline"}>{statusNames[p.status]}</Badge></TableCell><TableCell>{p.level??"—"}</TableCell><TableCell>{labelMap(p.map)}</TableCell></TableRow>)}</TableBody></Table></div>:<div className="empty-state">Nenhuma conta corresponde a esta consulta.</div>}
    {shown&&<><div className="pagination"><Button variant="outline" disabled={offset===0} onClick={()=>{resetData();setOffset(Math.max(0,offset-shown.pageSize));}}>Anterior</Button><span>{shown.players.length?shown.offset+1:0}–{shown.offset+shown.players.length} / {shown.total}</span><Button variant="outline" disabled={!shown.hasMore} onClick={()=>{resetData();setOffset(offset+shown.pageSize);}}>Próxima</Button></div>{shown.paginationLimited&&<p className="metric-caption">Limite de paginação atingido. Refine a busca.</p>}</>}
   </Card>
  </>}
 </section>;
}
