// Local built Worker and real browser against synthetic service bindings. No network to Cloudflare or game servers.
import assert from "node:assert/strict";
import {readFileSync,readdirSync} from "node:fs";
import {join,resolve,extname,sep} from "node:path";
import {randomBytes,randomUUID} from "node:crypto";
import {createRequire} from "node:module";
import {SignJWT} from "jose";
import {Miniflare,convertV4MiniflareOptions} from "miniflare";
import {sessionRegistry} from "../src/lib/admin-sessions.mjs";
const require=createRequire(import.meta.url),{chromium}=require("../../arcana/node_modules/playwright-core");
const artifact=resolve(".cloudflare/output/v1/workers/default"),bundle=join(artifact,"bundle"),assets=join(artifact,"assets");
const origin="https://presence-fixture.invalid",owner="qa-presence-owner@gmail.com",analyst="qa-presence-analyst@gmail.com",support="qa-presence-support@gmail.com",sessionKey=randomUUID()+randomUUID(),qaKey=randomUUID()+randomUUID(),stageKey=randomUUID()+randomUUID(),prodKey=randomUUID()+randomUUID();
const modules=[],scan=dir=>{for(const e of readdirSync(dir,{withFileTypes:true})){const p=join(dir,e.name);if(e.isDirectory())scan(p);else if(p.endsWith(".js"))modules.push({path:p,contents:readFileSync(p,"utf8"),type:"ESModule"});}};scan(bundle);modules.sort((a,b)=>Number(b.path===join(bundle,"index.js"))-Number(a.path===join(bundle,"index.js")));
const mime={".css":"text/css",".js":"text/javascript",".woff2":"font/woff2"};let stageCount=1,prodLive=false,calls=0;const directoryKey=randomUUID()+randomUUID(),officialDirectoryKey=randomUUID()+randomUUID(),moderator="qa-dir-moderator@gmail.com";
const mock=(environment,key)=>req=>{
 assert.equal(req.url,"https://arcana-presence.internal.invalid/v1/presence");assert.equal(req.method,"GET");
 assert.equal(req.headers.get("Authorization"),"Bearer "+key);assert.equal(req.headers.get("X-Arcana-Presence-Environment"),environment);calls++;
 if(environment==="production"&&!prodLive)return new Response(null,{status:404});
 return Response.json({schema:1,environment,online:environment==="staging"?stageCount:0,capacity:24,observedAt:new Date().toISOString(),private:"must not return"});
};
const directoryMock=(env,key)=>req=>{const u=new URL(req.url);assert.equal(u.origin,"https://arcana-directory.internal.invalid");assert.equal(u.pathname,"/v1/players");assert.equal(req.headers.get("Authorization"),"Bearer "+key);assert.ok(["owner","moderator"].includes(req.headers.get("X-Arcana-Directory-Role")));assert.equal(req.headers.get("X-Arcana-Directory-Environment"),env);calls++;if(env==="production")return new Response(null,{status:404});const all=[{accountKey:"a".repeat(24),name:"Ariel QA",characterState:"ready",level:9,map:"academy",status:"online"},{accountKey:"b".repeat(24),name:null,characterState:"no_character",level:null,map:null,status:"offline"}];const query=u.searchParams.get("q"),status=u.searchParams.get("status"),offset=Number(u.searchParams.get("offset"));const rows=all.filter(p=>(!query||p.name?.toLowerCase().startsWith(query.toLowerCase()))&&(status==="all"||status===p.status));return Response.json({schema:1,environment:env,registeredTotal:all.length,total:rows.length,offset,pageSize:50,observedAt:new Date().toISOString(),players:rows.slice(offset,offset+50)});};
const mf=new Miniflare(convertV4MiniflareOptions({modules,modulesRoot:bundle,compatibilityDate:"2026-12-23",host:"127.0.0.1",port:0,durableObjects:{ADMIN_SESSIONS:{className:"AdminSessions",useSQLite:true}},
 bindings:{ADMIN_EDGE_AUTH_MODE:"google",ADMIN_PUBLIC_ORIGIN:origin,ADMIN_GOOGLE_CLIENT_ID:"fixture.apps.googleusercontent.com",ADMIN_GOOGLE_CLIENT_SECRET:"synthetic-oauth-key",ADMIN_SESSION_SECRET:sessionKey,ADMIN_GOOGLE_EMAILS:[owner,analyst,support,moderator].join(","),ADMIN_ROLE_MAP_JSON:JSON.stringify({[owner]:"owner",[analyst]:"analyst",[support]:"support",[moderator]:"moderator"}),ARCANA_ADMIN_TOKEN:qaKey,STAGING_PRESENCE_TOKEN:stageKey,PRODUCTION_PRESENCE_TOKEN:prodKey,STAGING_DIRECTORY_TOKEN:directoryKey,PRODUCTION_DIRECTORY_TOKEN:officialDirectoryKey},
 ratelimits:{OAUTH_IP_LIMIT:{namespace_id:"64321",simple:{limit:10,period:60}},OAUTH_TOTAL_LIMIT:{namespace_id:"64322",simple:{limit:60,period:60}}},
 serviceBindings:{ASSETS(req){const p=resolve(assets,"."+new URL(req.url).pathname);if(!p.startsWith(assets+sep))return new Response(null,{status:404});try{return new Response(readFileSync(p),{headers:{"Content-Type":mime[extname(p)]||"application/octet-stream"}});}catch{return new Response(null,{status:404});}},
 ARCANA_GAME(req){const p=new URL(req.url).pathname;if(p==="/health")return Response.json({ok:true});assert.equal(req.headers.get("Authorization"),"Bearer "+qaKey);assert.ok(p.startsWith("/internal/admin/"));if(p==="/internal/admin/players")return Response.json({players:[],total:0,offset:0,hasMore:false});return Response.json({accounts:0,online:0,capacity:24,zeny:0,players:[],logs:[],series:[],catalog:[],environment:"staging"});},
 ARCANA_STAGE_PRESENCE:mock("staging",stageKey),ARCANA_PROD_PRESENCE:mock("production",prodKey),ARCANA_STAGE_DIRECTORY:directoryMock("staging",directoryKey),ARCANA_PROD_DIRECTORY:directoryMock("production",officialDirectoryKey),
 },outboundService:req=>{assert.fail("unexpected external request "+new URL(req.url).origin);}
}));
let browser;
try{
 await mf.ready;const registry=sessionRegistry(await mf.getDurableObjectNamespace("ADMIN_SESSIONS"));
 async function cookie(email){const jti=randomBytes(32).toString("base64url"),sub="fixture-"+email;assert.ok(await registry.issue(jti,Date.now()+600000,sub));return "__Host-arcana_admin_session="+await new SignJWT({email,sub,jti}).setProtectedHeader({alg:"HS256"}).setIssuer(origin).setAudience("arcana-admin-session").setIssuedAt().setExpirationTime("10m").sign(new TextEncoder().encode(sessionKey));}
 const co=await cookie(owner),ca=await cookie(analyst),cs=await cookie(support),cm=await cookie(moderator),req=(c,query="")=>mf.dispatchFetch(origin+"/api/admin/player-directory"+query,{headers:c?{Cookie:c}:{} });
 for(const c of [undefined,ca,cs])assert.equal((await req(c)).status,403);assert.equal(calls,0);
 for(const c of [co,cm]){const r=await req(c);assert.equal(r.status,200);const data=await r.json();assert.equal(data.registeredTotal,2);assert.equal(data.players.length,2);}
 assert.equal((await req(co,"?environment=production")).status,200);assert.equal((await (await req(co,"?environment=production")).json()).registeredTotal,null);
 assert.equal((await req(co,"?role=owner")).status,400);
 browser=await chromium.launch({channel:"chrome",headless:true,args:["--mute-audio"]});
 const context=await browser.newContext({viewport:{width:1365,height:920}});
 await context.addCookies([{name:co.split("=")[0],value:co.split("=")[1],url:origin,httpOnly:true,secure:true,sameSite:"Lax"}]);
 const page=await context.newPage(),errors=[],external=[];page.on("pageerror",e=>errors.push(e.message));
 await context.route("**/*",async route=>{const q=route.request(),u=new URL(q.url());if(!["http:","https:"].includes(u.protocol))return route.continue();if(u.origin!==origin){external.push(u.origin);return route.abort();}const r=await mf.dispatchFetch(u.href,{method:q.method(),headers:await q.allHeaders(),redirect:"manual",...(q.postDataBuffer()?{body:q.postDataBuffer()}:{})});const h=Object.fromEntries(r.headers);delete h["content-encoding"];delete h["content-length"];await route.fulfill({status:r.status,headers:h,body:Buffer.from(await r.arrayBuffer())});});
 await page.goto(origin+"/admin");await page.getByText("1 / 24",{exact:true}).waitFor();await page.getByRole("button",{name:"Jogadores",exact:true}).click();
 const directory=page.locator("[aria-label=\"Diretório de jogadores\"]");await directory.waitFor();await directory.getByText("Ariel QA",{exact:true}).waitFor();
 await directory.getByRole("cell",{name:"Sem personagem",exact:false}).waitFor();assert.equal(await directory.locator(".metric-value").first().innerText(),"2");
 await directory.getByPlaceholder("Buscar por início do nome").fill("Ariel");await directory.getByRole("button",{name:"Buscar",exact:true}).click();await directory.getByText("Ariel QA",{exact:true}).waitFor();assert.equal(await directory.locator(".metric-value").last().innerText(),"1");
 await directory.getByRole("tab",{name:"Oficial",exact:true}).click();await directory.getByText("Diretório indisponível neste ambiente. Nenhuma contagem confirmada.",{exact:true}).waitFor();assert.ok((await directory.locator(".metric-value").first().innerText()).includes("—"));assert.equal(await directory.getByText("Ariel QA",{exact:true}).count(),0);
 await directory.getByRole("tab",{name:"QA administrativo",exact:true}).click();await directory.getByText("Contas e controles do ambiente QA.",{exact:false}).waitFor();
 await directory.getByRole("tab",{name:"Homologação",exact:true}).click();await directory.getByText("Ariel QA",{exact:true}).waitFor();await page.setViewportSize({width:390,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);console.log("PASS real private Worker directory: owner/mod, no analyst/support; browser 2 actual-style account fixtures, search, inactive pending, official unavailable, separate QA, mobile.");
}finally{await browser?.close();await mf.dispose();}
