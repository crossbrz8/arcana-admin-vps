import assert from 'node:assert/strict';
import test from 'node:test';
import {generateKeyPair,SignJWT,createLocalJWKSet,exportJWK} from 'jose';
import {accessConfigured,verifiedAccessEmail,sameJsonOrigin,secureOrigin} from '../src/lib/access.mjs';
import {gameTarget} from '../src/lib/game-transport.mjs';
import {resolveRole,can} from '../src/lib/roles.ts';

const issuer='https://arcana-test.cloudflareaccess.com', aud='synthetic-audience-'.padEnd(40,'1'), origin='https://admin.example.invalid';
test('Access assertions validate signature issuer audience expiry human identity and mapped server role',async()=>{
 const {publicKey,privateKey}=await generateKeyPair('RS256');
 const jwk={...await exportJWK(publicKey),kid:'fixture-key',alg:'RS256'};
 const keys=createLocalJWKSet({keys:[jwk]});
 const make=({iss=issuer,audience=aud,expires=Math.floor(Date.now()/1000)+60,sub='person-fixture',email=' OWNER@QA.INVALID ',key=privateKey,withoutExpiry=false}={})=>{
   const jwt=new SignJWT({email}).setProtectedHeader({alg:'RS256',kid:'fixture-key'}).setIssuer(iss).setAudience(audience).setSubject(sub).setIssuedAt();
   return (withoutExpiry?jwt:jwt.setExpirationTime(expires)).sign(key);
 };
 const good=await make();const email=await verifiedAccessEmail(good,issuer,aud,keys);
 assert.equal(email,'owner@qa.invalid');
 const role=resolveRole(email,JSON.stringify({'owner@qa.invalid':'owner','analyst@qa.invalid':'analyst'}));
 assert.equal(role,'owner');assert.ok(can(role,'economy'));assert.equal(resolveRole(email,'{}'),null);
 for(const opts of [{iss:'https://wrong.cloudflareaccess.com'},{audience:'wrong-audience'},{expires:Math.floor(Date.now()/1000)-5},{withoutExpiry:true},{sub:''},{email:'invalid'}]){
   assert.equal(await verifiedAccessEmail(await make(opts),issuer,aud,keys),null);
 }
 const attacker=(await generateKeyPair('RS256')).privateKey;
 assert.equal(await verifiedAccessEmail(await make({key:attacker}),issuer,aud,keys),null);
 assert.equal(await verifiedAccessEmail(good,'https://untrusted.invalid',aud,keys),null);
 assert.equal(await verifiedAccessEmail(good,issuer,undefined,keys),null);
 assert.equal(await verifiedAccessEmail(null,issuer,aud,keys),null);
 for(const vals of [[undefined,aud,origin],[issuer,undefined,origin],[issuer,aud,'http://insecure.invalid'],['https://wrong.invalid',aud,origin],[issuer,aud,undefined]])assert.equal(accessConfigured(...vals),false);
 assert.equal(accessConfigured(issuer,aud,origin),true);
});

test('same-origin JSON write and private upstream constraints are fail-closed',async()=>{
 const post=(site,type='application/json')=>new Request(origin+'/api/admin/command',{method:'POST',headers:{Origin:site,'Content-Type':type}});
 assert.equal(sameJsonOrigin(post(origin),secureOrigin(origin)),true);
 assert.equal(sameJsonOrigin(post('https://untrusted.invalid'),secureOrigin(origin)),false);
 assert.equal(sameJsonOrigin(post(origin,'text/plain; note=application/json'),secureOrigin(origin)),false);
 assert.equal(sameJsonOrigin(post(origin),null),false);
 let captured;
 const binding={fetch:async request=>{captured=request;return Response.json({ok:true})}};
 const target=gameTarget('/internal/admin/overview',binding,'https://untrusted.invalid',undefined,false);
 assert.equal((await target.fetcher(new Request(target.url,{redirect:'error'}))).status,200);
 assert.equal(captured.url,'https://arcana-game.invalid/internal/admin/overview');
 assert.equal(captured.redirect,'error');
 assert.throws(()=>gameTarget('//untrusted.invalid/internal/admin/overview',binding,undefined,undefined,false));
 assert.throws(()=>gameTarget('/internal/admin/../profile',binding,undefined,undefined,false));
 assert.throws(()=>gameTarget('/internal/admin/overview',undefined,'https://untrusted.invalid','https://game.example.invalid',false));
 assert.throws(()=>gameTarget('/internal/admin/overview',undefined,'http://untrusted.invalid',undefined,true));
 assert.throws(()=>gameTarget('/health',undefined,'https://game.example.invalid/path','https://game.example.invalid',false));
 assert.equal(gameTarget('/health',undefined,'https://game.example.invalid','https://game.example.invalid',false).url.origin,'https://game.example.invalid');
 assert.equal(gameTarget('/health',undefined,'http://127.0.0.1:3000',undefined,true).url.origin,'http://127.0.0.1:3000');
});

import {googleConfig,googleAuthRoute,googleSession,verifyGoogleId} from '../src/lib/google-admin.mjs';
import {DatabaseSync} from 'node:sqlite';
import {AdminSessions,sessionRegistry} from '../src/lib/admin-sessions.mjs';

test('Google OIDC fixture: PKCE, state, nonce, verified allowlisted identity, signed cookie and logout',async()=>{
 const email='fixture-admin@gmail.com',sub='synthetic-sub';
 const values={ADMIN_PUBLIC_ORIGIN:origin,ADMIN_GOOGLE_CLIENT_ID:'fixture.apps.googleusercontent.com',
  ADMIN_GOOGLE_CLIENT_SECRET:'fixture-oauth-secret',ADMIN_SESSION_SECRET:'synthetic-session-test-secret-'.repeat(2),
  ADMIN_GOOGLE_EMAILS:email,ADMIN_ROLE_MAP_JSON:JSON.stringify({[email]:'owner'}),ADMIN_GOOGLE_SUB_MAP_JSON:JSON.stringify({[email]:sub})};
 const get=k=>values[k],cfg=googleConfig(get); assert.ok(cfg);
 const db=new DatabaseSync(":memory:");
 const storage={sql:{exec:(q,...args)=>({toArray:()=>db.prepare(q).all(...args)})},transactionSync:fn=>{db.exec("BEGIN");try{const r=fn();db.exec("COMMIT");return r;}catch(e){db.exec("ROLLBACK");throw e;}}};
 // SQL operations with no result still need executing (DO sql.exec eagerly executes).
 storage.sql.exec=(q,...args)=>{const st=db.prepare(q),rows=st.all(...args);return {toArray:()=>rows};};
 const object=new AdminSessions({storage}),registry=sessionRegistry({idFromName:x=>x,get:()=>({fetch:r=>object.fetch(r)})});
 assert.equal(googleConfig(k=>k==='ADMIN_SESSION_SECRET'?undefined:get(k)),null);
 assert.equal(googleConfig(k=>k==='ADMIN_GOOGLE_EMAILS'?'another@qa.invalid':get(k)),null);
 const login=await googleAuthRoute(new Request(origin+'/login'),cfg,registry);assert.equal(login.status,200);assert.ok((await login.text()).includes('Entrar com Google'));assert.ok(login.headers.get('Content-Security-Policy').includes("form-action 'self' https://accounts.google.com;"));
 const foreign=await googleAuthRoute(new Request(origin+'/auth/google/start',{method:'POST',headers:{Origin:'https://untrusted.invalid'}}),cfg,registry);
 assert.equal(foreign.status,403);
 const start=await googleAuthRoute(new Request(origin+'/auth/google/start',{method:'POST',headers:{Origin:origin}}),cfg,registry);
 assert.equal(start.status,303);
 const stateCookie=start.headers.getSetCookie()[0];assert.match(stateCookie,/Secure; HttpOnly; SameSite=Lax/);
 const transient=stateCookie.split(';')[0],auth=new URL(start.headers.get('Location'));
 assert.equal(auth.origin,'https://accounts.google.com'); assert.equal(auth.searchParams.get('redirect_uri'),origin+'/auth/google/callback');
 assert.equal(auth.searchParams.get('code_challenge_method'),'S256');assert.ok(!auth.searchParams.has('client_secret'));
 const {publicKey,privateKey}=await generateKeyPair('RS256');
 const keys=createLocalJWKSet({keys:[{...await exportJWK(publicKey),kid:'g-fixture',alg:'RS256'}]});
 const nonce=auth.searchParams.get('nonce'),state=auth.searchParams.get('state');
 const make=({address=email,verified=true,overrideNonce=nonce,issuer='https://accounts.google.com',aud=cfg.id,subject=sub}={})=>new SignJWT({email:address,email_verified:verified,nonce:overrideNonce})
   .setProtectedHeader({kid:'g-fixture',alg:'RS256'}).setIssuer(issuer).setAudience(aud).setSubject(subject).setIssuedAt().setExpirationTime('2m').sign(privateKey);
 let exchanges=0;
 const fetcher=async(url,init)=>{
   exchanges++; assert.equal(url,'https://oauth2.googleapis.com/token');assert.equal(init.redirect,'error');
   const form=init.body;assert.equal(form.get('code'),'fictional-code');assert.equal(form.get('redirect_uri'),origin+'/auth/google/callback');
   const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(form.get('code_verifier'))));
   assert.equal(Buffer.from(digest).toString('base64url'),auth.searchParams.get('code_challenge'));
   return Response.json({id_token:await make()});
 };
 const cb=value=>new Request(origin+'/auth/google/callback?code=fictional-code&state='+encodeURIComponent(value),{headers:{Cookie:transient}});
 assert.equal((await googleAuthRoute(cb('wrong-state'),cfg,registry,{fetcher,keys})).status,403);assert.equal(exchanges,0);
 const callback=await googleAuthRoute(cb(state),cfg,registry,{fetcher,keys});assert.equal(callback.status,303);assert.equal(callback.headers.get('location'),'/admin');
 const cookies=callback.headers.getSetCookie();assert.ok(cookies.some(v=>v.startsWith('__Host-arcana_google_state=;')&&v.includes('Max-Age=0')));
 const session=cookies.find(v=>v.startsWith('__Host-arcana_admin_session='));assert.match(session,/Secure; HttpOnly; SameSite=Lax/);
 const sessionPair=session.split(';')[0],h=new Headers({Cookie:sessionPair});
 assert.deepEqual(await googleSession(h,cfg,registry),{email,sub});assert.equal(await googleSession(new Headers({Cookie:sessionPair+'; '+sessionPair}),cfg,registry),null);
 assert.equal(await googleSession(new Headers({Cookie:sessionPair.slice(0,-10)+'modified'}),cfg,registry),null);
 assert.equal(await googleSession(h,{...cfg,emails:[]},registry),null,'revocation on every request');
 for(const opts of [{address:'other@gmail.com'},{verified:false},{overrideNonce:'wrong'}, {issuer:'https://untrusted.invalid'},{aud:'other.apps.googleusercontent.com'},{subject:'wrong'}])
   assert.equal(await verifyGoogleId(await make(opts),cfg,nonce,keys),null);
 assert.ok(await verifyGoogleId(await make(),cfg,nonce,keys));
 assert.equal((await googleAuthRoute(new Request(origin+'/auth/google/logout',{method:'POST',headers:{Origin:'https://untrusted.invalid'}}),cfg,registry)).status,403);
 const out=await googleAuthRoute(new Request(origin+'/auth/google/logout',{method:'POST',headers:{Origin:origin,Cookie:sessionPair}}),cfg,registry);
 assert.equal(out.status,200);assert.ok(out.headers.getSetCookie().some(v=>v.startsWith('__Host-arcana_admin_session=;')&&v.includes('Max-Age=0')));
 assert.equal(await googleSession(h,cfg,registry),null,'copied signed token denied immediately after logout');
 assert.equal(db.prepare('SELECT COUNT(*) n FROM admin_sessions').get().n,0);
 db.close();
});

import {loginRateStatus} from '../src/lib/google-admin.mjs';
test('OAuth limiter is independently enforced and fails closed; account list is exact',async()=>{
 const req=new Request(origin+'/auth/google/start',{method:'POST',headers:{'CF-Connecting-IP':'192.0.2.1'}});
 const yes={limit:async()=>({success:true})},no={limit:async()=>({success:false})};
 assert.equal(await loginRateStatus(req,yes,yes),200);assert.equal(await loginRateStatus(req,no,yes),429);
 assert.equal(await loginRateStatus(req,yes,no),429);assert.equal(await loginRateStatus(req,undefined,yes),503);
 assert.equal(await loginRateStatus(req,{limit:async()=>{throw Error('fixture')}},yes),503);
 const env={ADMIN_PUBLIC_ORIGIN:origin,ADMIN_GOOGLE_CLIENT_ID:'fixture.apps.googleusercontent.com',ADMIN_GOOGLE_CLIENT_SECRET:'fixture-oauth',ADMIN_SESSION_SECRET:'12345678901234567890123456789012',
 ADMIN_GOOGLE_EMAILS:'owner-fixture@gmail.com, partner-fixture@gmail.com',ADMIN_ROLE_MAP_JSON:'{"owner-fixture@gmail.com":"owner","partner-fixture@gmail.com":"support"}'};
 assert.deepEqual(googleConfig(k=>env[k]).emails,['owner-fixture@gmail.com','partner-fixture@gmail.com']);
 assert.equal(googleConfig(k=>k==='ARCANA_ADMIN_TOKEN'?env.ADMIN_SESSION_SECRET:env[k]),null);
 env.ADMIN_GOOGLE_EMAILS='unknown@gmail.com';assert.equal(googleConfig(k=>env[k]),null);
});
