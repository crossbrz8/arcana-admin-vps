// Intended to be copied to server/admin-overview.mjs in Arcana. No writes.
const headers={"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"};
const enc=value=>new TextEncoder().encode(value);
export async function authorizeAdmin(request,secret){
 if(request.method!=="GET"||typeof secret!=="string"||secret.length<32) return false;
 const actual=request.headers.get("Authorization")||"";
 if(actual.length>512) return false;
 // Compare fixed-length HMACs without early exit.
 const key=await crypto.subtle.importKey("raw",enc(secret),{name:"HMAC",hash:"SHA-256"},false,["sign","verify"]);
 const expected=await crypto.subtle.sign("HMAC",key,enc("Bearer "+secret));
 return crypto.subtle.verify("HMAC",key,expected,enc(actual));
}
const regionLabel={academy:"Academia",field:"Campos de Aurelion",chamber:"Câmara dos Espíritos"};
const safeString=(v,fallback)=>typeof v==="string"?v.slice(0,80):fallback;
const num=(v,fallback=0)=>Number.isFinite(v)?Math.max(0,Math.floor(v)):fallback;
const normalize=s=>s?.v===2?{...s,...s.roster?.[s.active]}:s;
async function playerDto({id,save},online,key){
 let s;try{s=normalize(JSON.parse(save));}catch{return null;}
 if(!s||typeof s!=="object")return null;
 const opaque=Array.from(new Uint8Array(await crypto.subtle.sign("HMAC",key,enc(id)))).slice(0,9).map(v=>v.toString(16).padStart(2,"0")).join("");
 return {id:opaque,name:safeString(s.name,"Sem nome"),spirit:safeString(s.primary,"Sem afinidade"),level:num(s.base?.level,1),status:online.has(id)?"online":"offline",region:regionLabel[s.map]||safeString(s.map,"Desconhecida"),zeny:num(s.zeny),outfit:safeString(s.outfit,"Padrão"),seals:Object.values(s.seals||{}).reduce((a,v)=>a+(Array.isArray(v)?v.length:v?1:0),0)};
}
export async function adminOverview(request,secret,sql,game){
 if(!await authorizeAdmin(request,secret)) return Response.json({error:"forbidden"},{status:403,headers});
 const online=new Set([...game.sessions.values()].filter(s=>s.player&&!s.player.dropped).map(s=>s.id));
 const stats=sql.exec("SELECT COUNT(*) AS accounts, COALESCE(SUM(CASE WHEN json_valid(save) THEN MAX(0, CAST(json_extract(save, '$.zeny') AS INTEGER)) ELSE 0 END),0) AS zeny FROM players").toArray()[0];
 const rows=sql.exec("SELECT id, save FROM players WHERE save IS NOT NULL AND json_valid(save) ORDER BY id LIMIT 50").toArray();
 const key=await crypto.subtle.importKey("raw",enc(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
 const players=(await Promise.all(rows.map(r=>playerDto(r,online,key)))).filter(Boolean);
 // Capped sample, never auth digests, email, salt, session IDs, full saves or raw account identifiers.
 return Response.json({accounts:num(stats.accounts),online:online.size,capacity:game.maxClients,zeny:num(stats.zeny),players,logs:[],series:[]},{headers});
}
