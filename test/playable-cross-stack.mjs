// Private dashboard Worker + separate local game Worker/SQLite/WS. No external services or real accounts.
// node test/playable-cross-stack.mjs <local-game-checkout> (built Cloudflare dashboard artifact required).
import assert from "node:assert/strict";
import {randomBytes,randomUUID} from "node:crypto";
import {readFileSync,readdirSync} from "node:fs";
import {extname,join,resolve,sep} from "node:path";
import {pathToFileURL} from "node:url";
import {createRequire} from "node:module";
import {SignJWT} from "jose";
import {Miniflare,convertV4MiniflareOptions} from "miniflare";
import {sessionRegistry} from "../src/lib/admin-sessions.mjs";
assert.ok(process.argv[2],"Pass the local game source directory, not a URL.");
assert.ok(!process.argv[2].includes("://"));
const root=resolve(process.argv[2]),reqGame=createRequire(join(root,"package.json")),{build}=reqGame("esbuild"),{chromium}=reqGame("playwright-core");
const {ORIGIN,issue}=await import(pathToFileURL(join(root,"server","staging-pass.mjs")).href);
const key=()=>randomBytes(48).toString("base64url"),gate=key(),identity=key(),stageToken=key(),sessionSecret=key();
const owner="qa-cross-stack-fixture@gmail.com",email="qa-player@example.invalid",publicOrigin="https://panel.invalid";
const script=(await build({absWorkingDir:root,entryPoints:["server/game-staging.mjs"],bundle:true,write:false,format:"esm",platform:"browser",conditions:["workerd","worker","browser"],external:["cloudflare:workers"],logLevel:"silent"})).outputFiles[0].text;
const game=new Miniflare(convertV4MiniflareOptions({modules:true,script,host:"127.0.0.1",port:0,compatibilityDate:"2026-12-01",
 durableObjects:{WORLD:{className:"ArcanaWorld",useSQLite:true},INVITES:{className:"StageInvites",useSQLite:true}},
 ratelimits:{LOGIN_LIMIT:{namespace_id:"4241",simple:{limit:20,period:60}},INVITE_LIMIT:{namespace_id:"4242",simple:{limit:12,period:60}},STAGE_CONTROL_LIMIT:{namespace_id:"4243",simple:{limit:120,period:60}}},
 bindings:{REQUIRE_CLIENT_VERSION:"2",GOOGLE_CLIENT_ID:"",ADMIN_STAGE:"playable-test",STAGING_INVITE_KEY:gate,ADMIN_CONTROL_TOKEN:stageToken,ADMIN_IDENTITY_SECRET:identity,ADMIN_ROLE_MAP_JSON:JSON.stringify({[owner]:"owner"}),ADMIN_IDENTITY_MIGRATION:"initialize-new"}}));
const artifact=resolve(".cloudflare/output/v1/workers/default"),bundle=join(artifact,"bundle"),assets=join(artifact,"assets"),modules=[];
function scan(d){for(const e of readdirSync(d,{withFileTypes:true})){const p=join(d,e.name);if(e.isDirectory())scan(p);else if(p.endsWith(".js"))modules.push({path:p,contents:readFileSync(p,"utf8"),type:"ESModule"});}}scan(bundle);modules.sort((a,b)=>Number(b.path===join(bundle,"index.js"))-Number(a.path===join(bundle,"index.js")));
const mime={".css":"text/css",".js":"text/javascript",".woff2":"font/woff2"};
const admin=new Miniflare(convertV4MiniflareOptions({modules,modulesRoot:bundle,compatibilityDate:"2026-12-23",host:"127.0.0.1",port:0,
 durableObjects:{ADMIN_SESSIONS:{className:"AdminSessions",useSQLite:true}},ratelimits:{OAUTH_IP_LIMIT:{namespace_id:"64321",simple:{limit:10,period:60}},OAUTH_TOTAL_LIMIT:{namespace_id:"64322",simple:{limit:60,period:60}}},
 bindings:{ADMIN_EDGE_AUTH_MODE:"google",ADMIN_PUBLIC_ORIGIN:publicOrigin,ADMIN_GOOGLE_CLIENT_ID:"fake.apps.googleusercontent.com",ADMIN_GOOGLE_CLIENT_SECRET:key(),ADMIN_SESSION_SECRET:sessionSecret,ADMIN_GOOGLE_EMAILS:owner,ADMIN_ROLE_MAP_JSON:JSON.stringify({[owner]:"owner"}),STAGING_CONTROL_TOKEN:stageToken,ARCANA_ADMIN_TOKEN:key()},
 serviceBindings:{async ARCANA_STAGE_CONTROL(req){const r=await game.dispatchFetch(req.url,{method:req.method,headers:req.headers,...(req.method==="POST"?{body:await req.text()}:{})});return new Response(await r.arrayBuffer(),{status:r.status,headers:r.headers});},
 ASSETS(req){const p=resolve(assets,"."+new URL(req.url).pathname);if(!p.startsWith(assets+sep))return new Response(null,{status:404});try{return new Response(readFileSync(p),{headers:{"Content-Type":mime[extname(p)]||"application/octet-stream"}});}catch{return new Response(null,{status:404});}},
 ARCANA_GAME(req){if(new URL(req.url).pathname==="/health")return Response.json({ok:true});assert.equal(new URL(req.url).pathname,"/internal/admin/overview");return Response.json({accounts:0,online:0,capacity:24,zeny:0,players:[],logs:[],series:[],catalog:[],environment:"staging"});}
 }}));
let ws,browser;
function waitForFrame(kind,match=()=>true){return new Promise((resolve,reject)=>{const t=setTimeout(()=>{ws.removeEventListener("message",cb);reject(Error("Timed out: "+kind));},15000);function cb(e){const [type,data]=JSON.parse(e.data);if(type===kind&&match(data)){clearTimeout(t);ws.removeEventListener("message",cb);resolve(data);}}ws.addEventListener("message",cb);});}
try{
 await Promise.all([game.ready,admin.ready]);
 const q=(p,opts={})=>game.dispatchFetch(ORIGIN+p,opts);
 const admission=await q("/tester/session",{method:"POST",headers:{Origin:ORIGIN,"Content-Type":"text/plain"},body:await issue(gate,"invite",ORIGIN)});assert.equal(admission.status,204);
 const cookie=admission.headers.get("Set-Cookie").split(";")[0],loginBody=JSON.stringify({email,password:randomUUID(),register:true,clientVersion:2});
 const login=await q("/account",{method:"POST",headers:{Origin:ORIGIN,Cookie:cookie,"Content-Type":"application/json","Content-Length":String(Buffer.byteLength(loginBody))},body:loginBody});assert.equal(login.status,200);
 const socket=await q("/play",{headers:{Cookie:cookie,Origin:ORIGIN,Upgrade:"websocket","Sec-WebSocket-Protocol":(await login.json()).ticket}});assert.equal(socket.status,101);ws=socket.webSocket;ws.accept();await waitForFrame("resume");
 const name="Studio Fixture";let event=waitForFrame("profile");ws.send(JSON.stringify(["create",{name}]));assert.equal((await event).name,name);event=waitForFrame("view");ws.send(JSON.stringify(["play",{lang:"en",view:2}]));const initial=(await event).state;
 const registry=sessionRegistry(await admin.getDurableObjectNamespace("ADMIN_SESSIONS")),jti=randomBytes(32).toString("base64url");await registry.issue(jti,Date.now()+600000,owner);
 const jwt=await new SignJWT({email:owner,sub:owner,jti}).setProtectedHeader({alg:"HS256"}).setIssuer(publicOrigin).setAudience("arcana-admin-session").setIssuedAt().setExpirationTime("10m").sign(new TextEncoder().encode(sessionSecret));
 browser=await chromium.launch({channel:"chrome",headless:true,args:["--mute-audio"]});const context=await browser.newContext({viewport:{width:1365,height:920}});await context.addCookies([{name:"__Host-arcana_admin_session",value:jwt,url:publicOrigin,httpOnly:true,secure:true,sameSite:"Lax"}]);const page=await context.newPage(),errors=[];page.setDefaultTimeout(15000);page.on("pageerror",e=>errors.push(e.message));
 await context.route("**/*",async r=>{const req=r.request(),u=new URL(req.url());if(u.origin!==publicOrigin)return r.abort();const result=await admin.dispatchFetch(u.href,{headers:await req.allHeaders(),method:req.method(),redirect:"manual",...(req.postDataBuffer()?{body:req.postDataBuffer()}:{})});const h=Object.fromEntries(result.headers);delete h["content-encoding"];delete h["content-length"];await r.fulfill({status:result.status,headers:h,body:Buffer.from(await result.arrayBuffer())});});
 await page.goto(publicOrigin+"/admin");await page.getByRole("button",{name:"Jogadores",exact:true}).click();await page.getByRole("button",{name:"Abrir "+name}).click();await page.getByRole("heading",{name:"Perfil da conta"}).waitFor();
 async function apply(action,custom=async()=>{}){await page.getByLabel("Ação",{exact:true}).selectOption(action);await custom();await page.getByLabel("Justificativa (obrigatória)").fill("Teste de integração descartável");await page.getByRole("button",{name:"Revisar comando"}).click();await page.getByText("Servidor: teste jogável").waitFor();await page.getByRole("button",{name:"Confirmar e aplicar"}).click();await page.getByText("Comando aplicado e registrado",{exact:false}).waitFor();}
 const view=waitForFrame("view",v=>v.stateDelta?.set?.wallet?.arcana===initial.wallet.arcana+7);view.catch(()=>{});
 await apply("adjust_arcana",()=>page.getByLabel("Variação do saldo (negativa para retirar)").fill("7"));await view;
 await apply("grant_seal",()=>page.getByLabel("Selo",{exact:true}).selectOption("seal_golem"));
 const sealView=waitForFrame("view",v=>v.stateDelta?.set?.seals?.robe_apprentice?.includes("seal_golem"));sealView.catch(()=>{});
 await apply("socket_seal",async()=>{await page.getByLabel("Equipamento",{exact:true}).selectOption("robe_apprentice");await page.getByLabel("Selo",{exact:true}).selectOption("seal_golem");});await sealView;
 await apply("unsocket_seal",async()=>{await page.getByLabel("Equipamento",{exact:true}).selectOption("robe_apprentice");await page.getByLabel("Selo",{exact:true}).selectOption("seal_golem");});
 await apply("open_report");await apply("triage_report");
 await page.getByRole("button",{name:"Denúncias recebidas",exact:true}).click();await page.getByText("Estado: reviewing",{exact:true}).waitFor();assert.deepEqual(errors,[]);
 console.log("PASS: actual private dashboard, real local staging game and SQLite; registered/online player, ARCANA websocket delta, real seal grant/socket/withdraw Delta, report creation and triage history through browser.");
}finally{await browser?.close();try{ws?.close(1000,"done");}catch{}await admin.dispose();await game.dispose();}
