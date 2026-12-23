// Dedicated server-to-server transport. No user-specified target URL or browser role is trusted.
const INTERNAL='https://arcana-directory.internal.invalid/v1/players',PAGE=50,MAX_OFFSET=10000;
const environments=['staging','production'],statuses=['all','online','offline','reconnecting','connected'];
const rowStates=['ready','no_character','unreadable'];
const roleAllowed=role=>['owner','moderator'].includes(role);
export function parsePlayerDirectoryQuery(url){
 const p=url.searchParams;
 for(const k of new Set(p.keys()))if(!['environment','q','status','offset'].includes(k)||p.getAll(k).length!==1)return null;
 const environment=p.get('environment')??'staging',q=(p.get('q')??'').trim(),status=p.get('status')??'all',raw=p.get('offset')??'0';
 if(!environments.includes(environment)||!statuses.includes(status)||q.length>64||q.includes('@')||/[\p{Cc}\p{Cf}]/u.test(q)||!/^\d{1,5}$/.test(raw)||Number(raw)>MAX_OFFSET)return null;
 return {environment,q,status,offset:Number(raw)};
}
const unavailable=environment=>({environment,state:'unavailable',registeredTotal:null,total:null,offset:0,pageSize:PAGE,hasMore:false,paginationLimited:false,observedAt:null,players:[]});
async function boundedJson(response){
 const reader=response.body?.getReader();if(!reader)throw Error('empty');
 const decoder=new TextDecoder('utf-8',{fatal:true});let n=0,text='';
 try{for(;;){const {done,value}=await reader.read();if(done)break;n+=value.byteLength;if(n>65536)throw Error('large');text+=decoder.decode(value,{stream:true});}return JSON.parse(text+decoder.decode());}
 catch{try{void reader.cancel().catch(()=>{});}catch{}throw Error('invalid_payload');}
 finally{reader.releaseLock();}
}
const int=v=>Number.isSafeInteger(v)&&v>=0;
function sanitize(data,query,now){
 const observed=Date.parse(data?.observedAt);
 if(!data||data.schema!==1||data.environment!==query.environment||!int(data.registeredTotal)||!int(data.total)||data.total>data.registeredTotal||
  data.offset!==query.offset||data.pageSize!==PAGE||!Array.isArray(data.players)||data.players.length!==Math.min(PAGE,Math.max(0,data.total-data.offset))||
  !Number.isFinite(observed)||Math.abs(now-observed)>30000)return null;
 const refs=new Set(),players=[];
 for(const p of data.players){
  if(!p||typeof p.accountKey!=='string'||!/^[0-9a-f]{24}$/.test(p.accountKey)||refs.has(p.accountKey)||
   !rowStates.includes(p.characterState)||!statuses.slice(1).includes(p.status)||
   !(p.name===null||typeof p.name==='string'&&Array.from(p.name).length<=80&&!/[@\p{Cc}\p{Cf}]/u.test(p.name))||
   !(p.level===null||Number.isSafeInteger(p.level)&&p.level>=1&&p.level<=100000)||
   !(p.map===null||typeof p.map==='string'&&/^[a-zA-Z0-9_:-]{1,40}$/.test(p.map))||
   (p.characterState!=='ready'&&(p.name!==null||p.level!==null||p.map!==null)))return null;
  refs.add(p.accountKey);players.push({accountKey:p.accountKey,name:p.name,characterState:p.characterState,level:p.level,map:p.map,status:p.status});
 }
 const remains=query.offset+players.length<data.total,canPage=query.offset+PAGE<=MAX_OFFSET;
 return {environment:query.environment,state:'live',registeredTotal:data.registeredTotal,total:data.total,offset:data.offset,pageSize:PAGE,hasMore:remains&&canPage,paginationLimited:remains&&!canPage,observedAt:new Date(observed).toISOString(),players};
}
export async function fetchPlayerDirectory(query,binding,token,role,{now=Date.now,timeoutMs=5000}={}){
 const fail=()=>unavailable(query.environment);
 if(!environments.includes(query.environment)||!roleAllowed(role)||!binding||typeof binding.fetch!=='function'||typeof token!=='string'||token.length<32||token.length>512)return fail();
 const controller=new AbortController();let timer;
 const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(Error('timeout'));},timeoutMs);});
 const load=async()=>{
  const url=new URL(INTERNAL);url.searchParams.set('offset',String(query.offset));url.searchParams.set('status',query.status);if(query.q)url.searchParams.set('q',query.q);
  const req=new Request(url,{method:'GET',headers:{Authorization:'Bearer '+token,'X-Arcana-Directory-Environment':query.environment,'X-Arcana-Directory-Role':role,Accept:'application/json'},redirect:'error',cache:'no-store',signal:controller.signal});
  const res=await binding.fetch(req);
  if(res.status!==200||!res.headers.get('Content-Type')?.toLowerCase().includes('application/json'))return fail();
  return sanitize(await boundedJson(res),query,now())??fail();
 };
 try{return await Promise.race([load(),timeout]);}catch{return fail();}finally{clearTimeout(timer);}
}
