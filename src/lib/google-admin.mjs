import {base64url,createRemoteJWKSet,SignJWT,jwtVerify} from 'jose';
import {secureOrigin} from './access.mjs';
const STATE='__Host-arcana_google_state',SESSION='__Host-arcana_admin_session';
const STATE_SECONDS=300,SESSION_SECONDS=3600;
const AUTH='https://accounts.google.com/o/oauth2/v2/auth',TOKEN='https://oauth2.googleapis.com/token';
const GOOGLE_KEYS=createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'),{timeoutDuration:3500,cacheMaxAge:600000,cooldownDuration:15000});
const encoder=new TextEncoder();
const validEmail=e=>typeof e==='string' && e.length<=254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
const normalize=e=>typeof e==='string'?e.trim().toLowerCase():'';
const random=()=>base64url.encode(crypto.getRandomValues(new Uint8Array(32)));
const subject=s=>typeof s==='string' && s.length>0 && s.length<=255;
const tokenKey=c=>encoder.encode(c.secret);
const roles=['owner','moderator','support','analyst'];
export function googleConfig(get) {
 try {
  const origin=secureOrigin(get('ADMIN_PUBLIC_ORIGIN')),id=get('ADMIN_GOOGLE_CLIENT_ID'),clientSecret=get('ADMIN_GOOGLE_CLIENT_SECRET'),secret=get('ADMIN_SESSION_SECRET');
  const roleMap=JSON.parse(get('ADMIN_ROLE_MAP_JSON')||'{}'),pins=JSON.parse(get('ADMIN_GOOGLE_SUB_MAP_JSON')||'{}');
  if(!origin||typeof id!=='string'||!id.endsWith('.apps.googleusercontent.com')||typeof clientSecret!=='string'||clientSecret.length<8||typeof secret!=='string'||encoder.encode(secret).length<32||secret===get("ARCANA_ADMIN_TOKEN")
     || !roleMap||Array.isArray(roleMap)||typeof roleMap!=='object'||!pins||Array.isArray(pins)||typeof pins!=='object')return null;
  const emails=[...new Set((get('ADMIN_GOOGLE_EMAILS')||'').split(',').map(normalize))].filter(e=>validEmail(e)&&Object.hasOwn(roleMap,e)&&roles.includes(roleMap[e]));
  if(!emails.length)return null;
  // A non-Gmail address is not a permanent Google identifier; pin its Google subject explicitly.
  if(emails.some(e=>!e.endsWith('@gmail.com')&&!subject(pins[e])))return null;
  if(emails.some(e=>Object.hasOwn(pins,e)&&!subject(pins[e])))return null;
  return {origin,id,clientSecret,secret,emails,pins};
 }catch{return null}
}
const permitted=(config,email,sub)=>config.emails.includes(email)&&subject(sub)&&(!Object.hasOwn(config.pins,email)||config.pins[email]===sub);
function cookieRead(headers,name){
 const values=(headers.get('cookie')||'').split(';').map(s=>s.trim()).filter(s=>s.startsWith(name+'=')).map(s=>s.slice(name.length+1));
 return values.length===1&&values[0].length<=5000?values[0]:null;
}
const cookie=(name,value,maxAge)=>name+'='+value+'; Path=/; Max-Age='+maxAge+'; Secure; HttpOnly; SameSite=Lax';
const sign=(config,audience,payload,seconds)=>new SignJWT(payload).setProtectedHeader({alg:'HS256',typ:'JWT'}).setIssuer(config.origin).setAudience(audience).setIssuedAt().setExpirationTime(Math.floor(Date.now()/1000)+seconds).sign(tokenKey(config));
async function verified(config,audience,value,required){
 if(!value)return null;
 try{return (await jwtVerify(value,tokenKey(config),{issuer:config.origin,audience,algorithms:['HS256'],requiredClaims:['exp','iat',...required]})).payload}catch{return null}
}
export async function googleSession(headers,config,registry){
 if(!config||!registry)return null;
 const p=await verified(config,'arcana-admin-session',cookieRead(headers,SESSION),['sub','email','jti']);
 if(!p)return null;
 const email=normalize(p.email);
 try{return permitted(config,email,p.sub)&&typeof p.jti==="string"&&await registry.valid(p.jti,p.sub)?{email,sub:p.sub}:null;}catch{return null;}
}
export async function verifyGoogleId(token,config,nonce,keys=GOOGLE_KEYS){
 if(typeof token!=='string'||token.length>16000)return null;
 try{
  const {payload:p}=await jwtVerify(token,keys,{issuer:['https://accounts.google.com','accounts.google.com'],audience:config.id,algorithms:['RS256'],maxTokenAge:'10m',requiredClaims:['exp','iat','sub','email','email_verified','nonce']});
  const email=normalize(p.email);
  if(p.email_verified!==true || p.nonce!==nonce || (p.azp!==undefined&&p.azp!==config.id) || (Array.isArray(p.aud)&&p.aud.length!==1&&p.azp!==config.id) || !permitted(config,email,p.sub))return null;
  return {email,sub:p.sub};
 }catch{return null}
}
const safeHeaders=()=>new Headers({'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow'});
function response(status,data,extraCookies=[]){
 const h=safeHeaders();for(const v of extraCookies)h.append('Set-Cookie',v);
 return Response.json(data,{status,headers:h});
}
function redirect(url,cookies=[]){
 const h=safeHeaders();h.set('Location',url);for(const v of cookies)h.append('Set-Cookie',v);
 return new Response(null,{status:303,headers:h});
}
function loginPage(){
 const h=safeHeaders();h.set('Content-Type','text/html; charset=utf-8');h.set('Referrer-Policy','same-origin');
 h.set('Content-Security-Policy',"default-src 'none'; style-src 'unsafe-inline'; form-action 'self' https://accounts.google.com; frame-ancestors 'none'; base-uri 'none'");
 return new Response('<!doctype html><html lang="pt-BR"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Arcana Control</title><style>html{color:#eee5d8;background:#101215;font:16px system-ui}body{min-height:100vh;margin:0;display:grid;place-items:center}main{max-width:360px;border:1px solid #34312c;border-radius:16px;background:#181a1e;padding:36px;box-shadow:0 16px 60px #0006;margin:16px}small{letter-spacing:.16em;color:#c9ae79}p{color:#aaa8a2;line-height:1.55}button{width:100%;border:1px solid #d5bb85;background:#d5bb85;color:#171615;border-radius:8px;padding:12px;font:600 15px system-ui;cursor:pointer}</style><main><small>ARCANA / CONTROL</small><h1>Portal privado</h1><p>Acesso exclusivo à equipe autorizada. Não use sua conta de jogador.</p><form action="/auth/google/start" method="post"><button>Entrar com Google</button></form></main></html>',{status:200,headers:h});
}
/**
 * Handles only the Google login/logout boundary. Callback uses fixed token endpoint; dependency injection is fixture-only.
 * All other paths are protected separately by googleSession + live role map.
 */
export async function googleAuthRoute(request,config,registry,{fetcher=fetch,keys=GOOGLE_KEYS}={}){
 if(!registry)return response(503,{error:"private_access_not_configured"});
 const url=new URL(request.url),path=url.pathname;
 if(url.origin!==config.origin)return response(403,{error:'forbidden_origin'});
 if(path==='/login' && request.method==='GET'){
   return await googleSession(request.headers,config,registry)?redirect('/admin'):loginPage();
 }
 if(path==='/auth/google/start'){
  if(request.method!=='POST'||request.headers.get('Origin')!==config.origin)return response(403,{error:'forbidden_origin'});
  const state=random(),nonce=random(),verifier=random();
  const challenge=base64url.encode(new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode(verifier))));
  const signed=await sign(config,'arcana-admin-oauth-state',{state,nonce,verifier},STATE_SECONDS);
  const auth=new URL(AUTH);
  auth.search=new URLSearchParams({client_id:config.id,redirect_uri:config.origin+'/auth/google/callback',response_type:'code',
    scope:'openid email',state,nonce,code_challenge:challenge,code_challenge_method:'S256',access_type:'online',prompt:'select_account'}).toString();
  return redirect(auth.toString(),[cookie(STATE,signed,STATE_SECONDS)]);
 }
 if(path==='/auth/google/callback'){
  const clear=cookie(STATE,'',0),deny=()=>response(403,{error:'login_denied'},[clear]);
  if(request.method!=='GET')return deny();
  const p=await verified(config,'arcana-admin-oauth-state',cookieRead(request.headers,STATE),['state','nonce','verifier']);
  const code=url.searchParams.get('code'), state=url.searchParams.get('state');
  if(!p||!code||code.length>3000||!state||p.state!==state||typeof p.nonce!=='string'||typeof p.verifier!=='string')return deny();
  try{
   const exchange=await fetcher(TOKEN,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},redirect:'error',
     signal:AbortSignal.timeout(6000),body:new URLSearchParams({grant_type:'authorization_code',code,client_id:config.id,client_secret:config.clientSecret,
       redirect_uri:config.origin+'/auth/google/callback',code_verifier:p.verifier})});
   if(!exchange.ok)return deny();
   const raw=await exchange.text();if(raw.length>64000)return deny();
   const identity=await verifyGoogleId(JSON.parse(raw).id_token,config,p.nonce,keys);if(!identity)return deny();
   const jti=random();
   if(!await registry.issue(jti,Date.now()+SESSION_SECONDS*1000,identity.sub))return deny();
   const signed=await sign(config,'arcana-admin-session',{...identity,jti},SESSION_SECONDS);
   return redirect('/admin',[clear,cookie(SESSION,signed,SESSION_SECONDS)]);
  }catch{return deny()}
 }
 if(path==='/auth/google/logout'){
  if(request.method!=='POST'||request.headers.get('Origin')!==config.origin)return response(403,{error:'forbidden_origin'});
  const p=await verified(config,'arcana-admin-session',cookieRead(request.headers,SESSION),['sub','email','jti']);
  try{if(p&&typeof p.jti==='string'&&!await registry.revoke(p.jti,p.sub))return response(503,{error:'logout_unavailable'});}
  catch{return response(503,{error:'logout_unavailable'});}
  return response(200,{ok:true},[cookie(SESSION,'',0),cookie(STATE,'',0)]);
 }
 return null;
}
export async function loginRateStatus(request,ipLimit,totalLimit){
 if(typeof ipLimit?.limit!=='function'||typeof totalLimit?.limit!=='function')return 503;
 try{
  const ip=(request.headers.get('CF-Connecting-IP')||'unknown').slice(0,64);
  const [a,b]=await Promise.all([ipLimit.limit({key:'oauth-ip:'+ip}),totalLimit.limit({key:'oauth-global'})]);
  return a?.success===true&&b?.success===true?200:429;
 }catch{return 503}
}
