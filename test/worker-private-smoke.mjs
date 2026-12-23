import assert from 'node:assert/strict';
import {Miniflare,convertV4MiniflareOptions} from 'miniflare';
import {SignJWT} from 'jose';
import {resolve,join} from 'node:path';
import {sessionRegistry} from '../src/lib/admin-sessions.mjs';
import {readdirSync,readFileSync} from 'node:fs';
const origin='https://arcana-fixture.invalid', email='fixture-owner@gmail.com',secret='synthetic-local-session-secret-for-build-test', token='synthetic-local-backend-token-for-test';
const root=resolve('.cloudflare/output/v1/workers/default');
const bindings={ADMIN_EDGE_AUTH_MODE:'google',ADMIN_PUBLIC_ORIGIN:origin,ADMIN_GOOGLE_CLIENT_ID:'fixture.apps.googleusercontent.com',ADMIN_GOOGLE_CLIENT_SECRET:'fixture-oauth-key',ADMIN_SESSION_SECRET:secret,ADMIN_GOOGLE_EMAILS:email,ADMIN_ROLE_MAP_JSON:JSON.stringify({[email]:'owner'}),ARCANA_ADMIN_TOKEN:token};
const calls=[];
const bundle=resolve(root,'bundle');const paths=[];function scan(dir){for(const e of readdirSync(dir,{withFileTypes:true})){const p=join(dir,e.name);if(e.isDirectory())scan(p);else if(e.name.endsWith('.js'))paths.push(p);}}scan(bundle);const main=resolve(bundle,'index.js');const modules=[main,...paths.filter(p=>p!==main)].map(p=>({type:'ESModule',path:p,contents:readFileSync(p,'utf8')}));
const mf=new Miniflare(convertV4MiniflareOptions({modules,modulesRoot:bundle,durableObjects:{ADMIN_SESSIONS:{className:'AdminSessions',useSQLite:true}},
 compatibilityDate:'2026-12-23',host:'127.0.0.1',port:0,bindings,
 ratelimits:{OAUTH_IP_LIMIT:{namespace_id:'64321',simple:{limit:10,period:60}},OAUTH_TOTAL_LIMIT:{namespace_id:'64322',simple:{limit:60,period:60}}},
 serviceBindings:{ASSETS:request=>{const p=new URL(request.url).pathname;if(p.startsWith('/_next/static/css/')){return new Response(readFileSync(resolve(root,'assets'+p)),{headers:{'Content-Type':'text/css'}})}return new Response(null,{status:404});},ARCANA_GAME:request=>{const path=new URL(request.url).pathname;calls.push(path);if(path==='/health')return new Response('ok');assert.equal(request.headers.get('Authorization'),'Bearer '+token);assert.equal(request.headers.get('X-Admin-Actor'),email);return Response.json({accounts:0,online:0,capacity:24,zeny:0,players:[],logs:[],series:[],catalog:[],environment:'staging'});}}
}));
try{await mf.ready;
 const req=(p,init)=>mf.dispatchFetch(origin+p,init);
 let r=await req('/login'); console.log('login',r.status,(await r.text()).slice(0,80));assert.equal(r.status,200);
 r=await req('/admin',{redirect:'manual'});console.log('anonymous admin',r.status);assert.equal(r.status,303);
 const css='/_next/static/css/'+readdirSync(resolve(root,'assets/_next/static/css'))[0];
 for(const p of ['/api/admin/overview','/preview',css]){r=await req(p);console.log('anonymous',p,r.status);assert.equal(r.status,403)}
 const ns=await mf.getDurableObjectNamespace('ADMIN_SESSIONS');const registry=sessionRegistry(ns),jti='q'.repeat(43);assert.ok(await registry.issue(jti,Date.now()+300000,"fixture-user"));const cookie='__Host-arcana_admin_session='+await new SignJWT({email,sub:'fixture-user',jti}).setProtectedHeader({alg:'HS256'}).setIssuer(origin).setAudience('arcana-admin-session').setIssuedAt().setExpirationTime('5m').sign(new TextEncoder().encode(secret));
 r=await req('/api/admin/overview',{headers:{Cookie:cookie}});console.log('authorized overview',r.status);assert.equal(r.status,200);assert.equal((await r.json()).mode,'live');
 assert.ok(calls.includes('/internal/admin/overview'));
 r=await req('/admin',{headers:{Cookie:cookie},redirect:'manual'});console.log('authorized admin',r.status);assert.equal(r.status,200);assert.ok((await r.text()).includes('Arcana'));
 r=await req(css,{headers:{Cookie:cookie}});console.log('authorized stylesheet',r.status);assert.equal(r.status,200);
 r=await req('/preview',{headers:{Cookie:cookie}});console.log('authorized preview',r.status);assert.equal(r.status,404);
 r=await req('/api/admin/command',{method:'POST',headers:{Cookie:cookie,Origin:'https://wrong.invalid','Content-Type':'application/json'},body:'{}'});console.log('write origin denied',r.status);assert.equal(r.status,403);
 r=await req('/auth/google/logout',{method:'POST',headers:{Cookie:cookie,Origin:origin}});assert.equal(r.status,200);r=await req('/api/admin/overview',{headers:{Cookie:cookie}});assert.equal(r.status,403);console.log('PASS: built Worker private boundary, actual Next route, static assets, service binding, logout replay and CSRF.');
}finally{await mf.dispose();}
