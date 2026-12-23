// Only server-side named service bindings may be supplied. URLs are never caller-configurable.
const URL='https://arcana-presence.internal.invalid/v1/presence';
const environments=['staging','production'];
const unavailable=environment=>({environment,state:'unavailable',online:null,capacity:null,observedAt:null});
async function boundedJson(response){
 const reader=response.body?.getReader();if(!reader)throw Error('empty');
 const decoder=new TextDecoder('utf-8',{fatal:true});let n=0,text='';
 try{for(;;){const {done,value}=await reader.read();if(done)break;n+=value.byteLength;if(n>1024)throw Error('large');text+=decoder.decode(value,{stream:true});}return JSON.parse(text+decoder.decode());}
 catch{try{void reader.cancel().catch(()=>{});}catch{}throw Error('invalid_payload');}
 finally{reader.releaseLock();}
}
export async function fetchWorldPresence(environment,binding,token,{now=Date.now,timeoutMs=5000}={}){
 const fail=()=>unavailable(environment);
 if(!environments.includes(environment)||!binding||typeof binding.fetch!=='function'||typeof token!=='string'||token.length<32||token.length>512)return fail();
 const controller=new AbortController();let timer;const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(Error('timeout'));},timeoutMs);});
 const load=async()=>{
  const req=new Request(URL,{method:'GET',headers:{Authorization:'Bearer '+token,'X-Arcana-Presence-Environment':environment,Accept:'application/json'},redirect:'error',cache:'no-store',signal:controller.signal});
  const res=await binding.fetch(req);
  if(res.status!==200||!res.headers.get('Content-Type')?.toLowerCase().includes('application/json'))return fail();
  const data=await boundedJson(res),observed=Date.parse(data?.observedAt);
  if(!data||data.schema!==1||data.environment!==environment||!Number.isSafeInteger(data.online)||data.online<0||
    !Number.isSafeInteger(data.capacity)||data.capacity<1||data.online>data.capacity||
    typeof data.observedAt!=='string'||!Number.isFinite(observed)||Math.abs(now()-observed)>30000)return fail();
  // Never relay arbitrary upstream fields or player detail, even if a backend is accidentally misconfigured.
  return {environment,state:'live',online:data.online,capacity:data.capacity,observedAt:new Date(observed).toISOString()};
 };
 try{return await Promise.race([load(),timeout]);}catch{return fail();}finally{clearTimeout(timer);}
}
