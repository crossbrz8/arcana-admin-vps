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
const mime={".css":"text/css",".js":"text/javascript",".woff2":"font/woff2"};let stageCount=1,prodLive=false,calls=0;
const mock=(environment,key)=>req=>{
 assert.equal(req.url,"https://arcana-presence.internal.invalid/v1/presence");assert.equal(req.method,"GET");
 assert.equal(req.headers.get("Authorization"),"Bearer "+key);assert.equal(req.headers.get("X-Arcana-Presence-Environment"),environment);calls++;
 if(environment==="production"&&!prodLive)return new Response(null,{status:404});
 return Response.json({schema:1,environment,online:environment==="staging"?stageCount:0,capacity:24,observedAt:new Date().toISOString(),private:"must not return"});
};
const mf=new Miniflare(convertV4MiniflareOptions({modules,modulesRoot:bundle,compatibilityDate:"2026-12-23",host:"127.0.0.1",port:0,durableObjects:{ADMIN_SESSIONS:{className:"AdminSessions",useSQLite:true}},
 bindings:{ADMIN_EDGE_AUTH_MODE:"google",ADMIN_PUBLIC_ORIGIN:origin,ADMIN_GOOGLE_CLIENT_ID:"fixture.apps.googleusercontent.com",ADMIN_GOOGLE_CLIENT_SECRET:"synthetic-oauth-key",ADMIN_SESSION_SECRET:sessionKey,ADMIN_GOOGLE_EMAILS:[owner,analyst,support].join(","),ADMIN_ROLE_MAP_JSON:JSON.stringify({[owner]:"owner",[analyst]:"analyst",[support]:"support"}),ARCANA_ADMIN_TOKEN:qaKey,STAGING_PRESENCE_TOKEN:stageKey,PRODUCTION_PRESENCE_TOKEN:prodKey},
 ratelimits:{OAUTH_IP_LIMIT:{namespace_id:"64321",simple:{limit:10,period:60}},OAUTH_TOTAL_LIMIT:{namespace_id:"64322",simple:{limit:60,period:60}}},
 serviceBindings:{ASSETS(req){const p=resolve(assets,"."+new URL(req.url).pathname);if(!p.startsWith(assets+sep))return new Response(null,{status:404});try{return new Response(readFileSync(p),{headers:{"Content-Type":mime[extname(p)]||"application/octet-stream"}});}catch{return new Response(null,{status:404});}},
 ARCANA_GAME(req){const p=new URL(req.url).pathname;if(p==="/health")return Response.json({ok:true});assert.equal(req.headers.get("Authorization"),"Bearer "+qaKey);assert.ok(p.startsWith("/internal/admin/"));return Response.json({accounts:0,online:0,capacity:24,zeny:0,players:[],logs:[],series:[],catalog:[],environment:"staging"});},
 ARCANA_STAGE_PRESENCE:mock("staging",stageKey),ARCANA_PROD_PRESENCE:mock("production",prodKey),
 },outboundService:req=>{assert.fail("unexpected external request "+new URL(req.url).origin);}
}));
let browser;
try{
 await mf.ready;const registry=sessionRegistry(await mf.getDurableObjectNamespace("ADMIN_SESSIONS"));
 async function cookie(email){const jti=randomBytes(32).toString("base64url"),sub="fixture-"+email;assert.ok(await registry.issue(jti,Date.now()+600000,sub));return "__Host-arcana_admin_session="+await new SignJWT({email,sub,jti}).setProtectedHeader({alg:"HS256"}).setIssuer(origin).setAudience("arcana-admin-session").setIssuedAt().setExpirationTime("10m").sign(new TextEncoder().encode(sessionKey));}
 const co=await cookie(owner),ca=await cookie(analyst),cs=await cookie(support),req=c=>mf.dispatchFetch(origin+"/api/admin/presence",{headers:c?{Cookie:c}:{}});
 assert.equal((await req()).status,403);assert.equal((await req(cs)).status,403);assert.equal(calls,0);
 for(const c of [co,ca]){const r=await req(c);assert.equal(r.status,200);const data=await r.json();assert.equal(data.staging.online,1);assert.equal(data.production.online,null);assert.ok(!JSON.stringify(data).includes("private"));}
 browser=await chromium.launch({channel:"chrome",headless:true,args:["--mute-audio"]});
 const context=await browser.newContext({viewport:{width:1365,height:920}});
 await context.addCookies([{name:co.split("=")[0],value:co.split("=")[1],url:origin,httpOnly:true,secure:true,sameSite:"Lax"}]);
 const page=await context.newPage(),errors=[],external=[];page.on("pageerror",e=>errors.push(e.message));
 await context.route("**/*",async route=>{const q=route.request(),u=new URL(q.url());if(!["http:","https:"].includes(u.protocol))return route.continue();if(u.origin!==origin){external.push(u.origin);return route.abort();}const r=await mf.dispatchFetch(u.href,{method:q.method(),headers:await q.allHeaders(),redirect:"manual",...(q.postDataBuffer()?{body:q.postDataBuffer()}:{})});const h=Object.fromEntries(r.headers);delete h["content-encoding"];delete h["content-length"];await route.fulfill({status:r.status,headers:h,body:Buffer.from(await r.arrayBuffer())});});
 await page.goto(origin+"/admin");const label=page.getByLabel("Jogadores online por ambiente");
 await label.waitFor();const stage=label.locator("[aria-label='Homologa\u00e7\u00e3o']"),prod=label.locator("[aria-label='Jogo oficial']");
 await stage.getByText("1 / 24",{exact:true}).waitFor();await prod.getByText("Indispon\u00edvel",{exact:true}).waitFor();
 assert.ok((await prod.locator(".metric-value").innerText()).includes("\u2014"));
 stageCount=0;prodLive=true;await page.getByRole("button",{name:"Atualizar",exact:true}).click();
 await stage.getByText("0 / 24",{exact:true}).waitFor();await prod.getByText("0 / 24",{exact:true}).waitFor();
 await page.setViewportSize({width:390,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
 console.log("PASS: actual Worker auth and dedicated mock bindings; browser separately renders staging 1, official unavailable, verified zero after refresh; mobile.");
}finally{await browser?.close();await mf.dispose();}
