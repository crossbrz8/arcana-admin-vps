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

test('Google OIDC fixture: PKCE, state, nonce, verified allowlisted identity, signed cookie and logout',async()=>{
 const email='fixture-admin@gmail.com',sub='synthetic-sub';
 const values={ADMIN_PUBLIC_ORIGIN:origin,ADMIN_GOOGLE_CLIENT_ID:'fixture.apps.googleusercontent.com',
  ADMIN_GOOGLE_CLIENT_SECRET:'fixture-oauth-secret',ADMIN_SESSION_SECRET:'synthetic-session-test-secret-'.repeat(2),
  ADMIN_GOOGLE_EMAILS:email,ADMIN_ROLE_MAP_JSON:JSON.stringify({[email]:'owner'}),ADMIN_GOOGLE_SUB_MAP_JSON:JSON.stringify({[email]:sub})};
 const get=k=>values[k],cfg=googleConfig(get); assert.ok(cfg);
 assert.equal(googleConfig(k=>k==='ADMIN_SESSION_SECRET'?undefined:get(k)),null);
 assert.equal(googleConfig(k=>k==='ADMIN_GOOGLE_EMAILS'?'another@qa.invalid':get(k)),null);
 const login=await googleAuthRoute(new Request(origin+'/login'),cfg);assert.equal(login.status,200);assert.ok((await login.text()).includes('Entrar com Google'));
 const foreign=await googleAuthRoute(new Request(origin+'/auth/google/start',{method:'POST',headers:{Origin:'https://untrusted.invalid'}}),cfg);
 assert.equal(foreign.status,403);
 const start=await googleAuthRoute(new Request(origin+'/auth/google/start',{method:'POST',headers:{Origin:origin}}),cfg);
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
 assert.equal((await googleAuthRoute(cb('wrong-state'),cfg,{fetcher,keys})).status,403);assert.equal(exchanges,0);
 const callback=await googleAuthRoute(cb(state),cfg,{fetcher,keys});assert.equal(callback.status,303);assert.equal(callback.headers.get('location'),'/admin');
 const cookies=callback.headers.getSetCookie();assert.ok(cookies.some(v=>v.startsWith('__Host-arcana_google_state=;')&&v.includes('Max-Age=0')));
 const session=cookies.find(v=>v.startsWith('__Host-arcana_admin_session='));assert.match(session,/Secure; HttpOnly; SameSite=Lax/);
 const sessionPair=session.split(';')[0],h=new Headers({Cookie:sessionPair});
 assert.deepEqual(await googleSession(h,cfg),{email,sub});assert.equal(await googleSession(new Headers({Cookie:sessionPair+'; '+sessionPair}),cfg),null);
 assert.equal(await googleSession(new Headers({Cookie:sessionPair.slice(0,-10)+'modified'}),cfg),null);
 assert.equal(await googleSession(h,{...cfg,emails:[]}),null,'revocation on every request');
 for(const opts of [{address:'other@gmail.com'},{verified:false},{overrideNonce:'wrong'}, {issuer:'https://untrusted.invalid'},{aud:'other.apps.googleusercontent.com'},{subject:'wrong'}])
   assert.equal(await verifyGoogleId(await make(opts),cfg,nonce,keys),null);
 assert.ok(await verifyGoogleId(await make(),cfg,nonce,keys));
 assert.equal((await googleAuthRoute(new Request(origin+'/auth/google/logout',{method:'POST',headers:{Origin:'https://untrusted.invalid'}}),cfg)).status,403);
 const out=await googleAuthRoute(new Request(origin+'/auth/google/logout',{method:'POST',headers:{Origin:origin,Cookie:sessionPair}}),cfg);
 assert.equal(out.status,200);assert.ok(out.headers.getSetCookie().some(v=>v.startsWith('__Host-arcana_admin_session=;')&&v.includes('Max-Age=0')));
});
