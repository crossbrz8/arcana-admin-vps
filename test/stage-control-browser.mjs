// Actual compiled private panel + intercepted stage API. All principals, saves and actions synthetic.
import assert from "node:assert/strict";
import {readFileSync,readdirSync,mkdirSync} from "node:fs";
import {join,resolve,extname,sep} from "node:path";
import {randomUUID,randomBytes} from "node:crypto";
import {createRequire} from "node:module";
import {SignJWT} from "jose";
import {Miniflare,convertV4MiniflareOptions} from "miniflare";
import {sessionRegistry} from "../src/lib/admin-sessions.mjs";
const {chromium}=createRequire(import.meta.url)("../../arcana/node_modules/playwright-core");
const artifact=resolve(".cloudflare/output/v1/workers/default"),bundle=join(artifact,"bundle"),assets=join(artifact,"assets");
const origin="https://arcana-fixture.invalid",owner="qa-player-owner@gmail.com",mod="qa-player-mod@gmail.com",support="qa-player-support@gmail.com",analyst="qa-player-analyst@gmail.com",secret=randomUUID()+randomUUID(),token=randomUUID()+randomUUID(),qa=randomUUID()+randomUUID(),roleMap={[owner]:"owner",[mod]:"moderator",[support]:"support",[analyst]:"analyst"};
const stageOrigin="https://arcana-stage-control.invalid",ref="a".repeat(80),accountKey="b".repeat(20),path="/api/admin/playable-control";
const modules=[],scan=d=>{for(const entry of readdirSync(d,{withFileTypes:true})){const p=join(d,entry.name);if(entry.isDirectory())scan(p);else if(p.endsWith(".js"))modules.push({path:p,contents:readFileSync(p,"utf8"),type:"ESModule"});}};scan(bundle);modules.sort((a,b)=>Number(b.path===join(bundle,"index.js"))-Number(a.path===join(bundle,"index.js")));
const fixture={id:ref,accountKey,name:"Control QA",spirit:"Ignis",level:7,status:"online",region:"Academia",zeny:0,outfit:"Teste",seals:0,balances:{runar:82,arcana:10},economySchema:"wallet-v2",saveStatus:"ready",dataSource:"live",savedVersion:2,activeSpirit:"Ignis",capabilities:{grantItem:true,adjustRunar:true},inventory:{potion_hp:5},storage:{},quests:{},characters:[],suspended:false,suspension:null,ledger:[]};
const pending={...fixture,id:"c".repeat(80),accountKey:"d".repeat(20),name:"Sem personagem",saveStatus:"pending_character",level:null,spirit:null,region:null,balances:{},economySchema:null,capabilities:{grantItem:false,adjustRunar:false},inventory:{},status:"offline",dataSource:"none"};
 const directoryToken=randomUUID()+randomUUID();
 const calls=[],mutations=[],history=[];let marker=true,offline=false;
const reports=[],prodToken=randomUUID()+randomUUID(),prodRef="a9".repeat(40),prodKey="f0".repeat(10),prodOps=[];
const policy=process.argv.find(v=>v.startsWith("--policy="))?.slice(9)??"enabled";
let prodMarker="production",prodReadOnly=false;
const chr={spirit:"ignis",active:true,level:7,tier:0,look:{},stats:{},equipment:{weapon:"practice"},seals:{},spells:[],sealGear:[{gear:"practice",slot:"accessory2",sockets:2,seals:[]}],runeGear:[{gear:"practice",slot:"weapon",capacity:2,runes:[]}]};
Object.assign(fixture.capabilities,{adjustArcana:true,manageSeals:true,manageRunes:true,manageReports:true});
fixture.characters=[chr];fixture.inventory.seal_example=1;
const mime={".css":"text/css",".js":"text/javascript",".woff2":"font/woff2"};
const mf=new Miniflare(convertV4MiniflareOptions({modules,modulesRoot:bundle,compatibilityDate:"2026-12-23",host:"127.0.0.1",port:0,durableObjects:{ADMIN_SESSIONS:{className:"AdminSessions",useSQLite:true}},
 bindings:{ADMIN_EDGE_AUTH_MODE:"google",ADMIN_PUBLIC_ORIGIN:origin,ADMIN_GOOGLE_CLIENT_ID:"fixture.apps.googleusercontent.com",ADMIN_GOOGLE_CLIENT_SECRET:"synthetic-key",ADMIN_SESSION_SECRET:secret,ADMIN_GOOGLE_EMAILS:Object.keys(roleMap).join(","),ADMIN_ROLE_MAP_JSON:JSON.stringify(roleMap),ARCANA_ADMIN_TOKEN:qa,PRODUCTION_CONTROL_ENABLED:policy==="closed"?"off":policy==="read-only"?"approved-read-only-v1":"approved-production-v1",PRODUCTION_CONTROL_TOKEN:policy==="collision"?token:prodToken,STAGING_CONTROL_TOKEN:token,STAGING_DIRECTORY_TOKEN:directoryToken},
 ratelimits:{OAUTH_IP_LIMIT:{namespace_id:"64321",simple:{limit:10,period:60}},OAUTH_TOTAL_LIMIT:{namespace_id:"64322",simple:{limit:60,period:60}}},
 serviceBindings:{
 ASSETS(req){const p=resolve(assets,"."+new URL(req.url).pathname);if(!p.startsWith(assets+sep))return new Response(null,{status:404});try{return new Response(readFileSync(p),{headers:{"Content-Type":mime[extname(p)]||"application/octet-stream"}});}catch{return new Response(null,{status:404});}},
 ARCANA_GAME(req){const p=new URL(req.url).pathname;assert.ok(!["/internal/admin/players","/internal/admin/player","/internal/admin/command","/internal/admin/player/history"].includes(p),"no stage read/write may fall back to QA");if(p==="/health")return Response.json({ok:true});assert.equal(req.headers.get("Authorization"),"Bearer "+qa);return Response.json({accounts:0,online:0,capacity:24,zeny:0,players:[],logs:[],series:[],catalog:[],environment:"staging"});},
 async ARCANA_STAGE_DIRECTORY(req){assert.equal(req.headers.get("Authorization"),"Bearer "+directoryToken);return Response.json({schema:1,environment:"staging",registeredTotal:2,total:2,offset:0,pageSize:50,observedAt:new Date().toISOString(),players:[{accountKey:"e".repeat(24),name:"Control QA",characterState:"ready",level:7,map:"academy",status:"online"},{accountKey:"f".repeat(24),name:null,characterState:"no_character",level:null,map:null,status:"offline"}]});},
 async ARCANA_PROD_CONTROL(req){
  const u=new URL(req.url);assert.equal(u.origin,"https://arcana-production-control.invalid");assert.equal(req.headers.get("Authorization"),"Bearer "+prodToken);assert.equal(req.headers.get("X-Arcana-Control-Environment"),"production");assert.equal(req.headers.get("X-Admin-Actor"),owner);
  const item={...fixture,id:prodRef,accountKey:prodKey,name:"Official Fixture"},res=(v,s=200)=>Response.json(v,{status:s,headers:{"X-Arcana-Control-Environment":prodMarker}});
  if(u.pathname.endsWith("/capabilities"))return res({environment:"production",role:"owner",readOnly:prodReadOnly,catalog:["potion_hp"],capabilities:{grantItem:true,adjustRunar:true,permanentBan:true}});
  if(u.pathname.endsWith("/players"))return res({players:[item],total:1,offset:0,hasMore:false});
  if(u.pathname.endsWith("/player"))return u.searchParams.get("ref")===prodRef?res(item):res({},400);
  if(u.pathname.endsWith("/history"))return res({entries:[],total:0,offset:0,available:true});
  if(u.pathname.endsWith("/command")){const cmd=await req.json();assert.equal(cmd.ref,prodRef);assert.ok(!prodReadOnly);prodOps.push(cmd);return res({ok:true});}
  return res({},404);
 },
 async ARCANA_STAGE_CONTROL(req){
  const u=new URL(req.url);assert.equal(u.origin,stageOrigin);assert.equal(req.headers.get("Authorization"),"Bearer "+token);const role=roleMap[req.headers.get("X-Admin-Actor")];assert.equal(req.headers.get("X-Arcana-Role"),role);assert.ok(role&&role!=="analyst");calls.push(u.pathname);
  const res=(value,status=200)=>Response.json(value,{status,headers:marker?{"X-Arcana-Control-Environment":"playable-test"}:{}});
  if(offline)return res({error:"offline"},503);
  if(u.pathname.endsWith("/capabilities"))return res({environment:"playable-test",role,sealCatalog:[{id:"seal_example",slot:"accessory",unique:false}],runeCatalog:["other_rune","focus"],catalog:["potion_hp"],capabilities:{adjustArcana:role==="owner",manageSeals:role==="owner",manageRunes:role==="owner",manageReports:["owner","moderator"].includes(role),adjustRunar:role==="owner",grantItem:role==="owner",permanentBan:role==="owner"}});
  if(u.pathname.endsWith("/players"))return res({players:[fixture,pending],total:2,offset:0,hasMore:false});
  if(u.pathname.endsWith("/player")){const selected=u.searchParams.get("ref");assert.ok([ref,pending.id].includes(selected));return res(selected===ref?fixture:pending);}
  if(u.pathname.endsWith("/history"))return res({entries:u.searchParams.get("kind")==="reports"?reports:history,total:u.searchParams.get("kind")==="reports"?reports.length:history.length,offset:0,hasMore:false,available:true});
  if(u.pathname.endsWith("/command")){
   const body=await req.json();assert.equal(body.ref,ref);assert.ok(body.reason.length>=6);assert.ok(["owner","moderator"].includes(role));if(["grant_item","adjust_runar","ban_permanent"].includes(body.action))assert.equal(role,"owner");
   if(body.action==="adjust_arcana")fixture.balances.arcana+=body.amount;
   if(body.action==="grant_seal")fixture.inventory[body.item]+=body.amount;
   if(body.action==="socket_seal"||body.action==="unsocket_seal"){assert.equal(body.spirit,"ignis");assert.equal(body.gear,"practice");assert.deepEqual(body.expectedSeals,chr.sealGear[0].seals);if(body.action==="socket_seal")chr.sealGear[0].seals.push(body.item);else chr.sealGear[0].seals=[];}
   if(body.action==="inscribe_rune"||body.action==="remove_rune"){assert.equal(body.spirit,"ignis");assert.equal(body.gear,"practice");assert.deepEqual(body.expectedRunes,chr.runeGear[0].runes);if(body.action==="inscribe_rune")chr.runeGear[0].runes.push(body.rune);else chr.runeGear[0].runes=[];}
   if(body.action==="open_report")reports.push({id:randomUUID(),category:body.category,status:"open"});
   if(body.action==="triage_report"){assert.equal(body.reportId,reports[0].id);assert.equal(body.expectedStatus,reports[0].status);reports[0].status=body.status;}
   mutations.push(body);history.unshift({action:body.action,time:new Date().toISOString(),reason:body.reason});
   if(body.action==="grant_item")fixture.inventory.potion_hp+=body.amount;
   if(body.action==="adjust_runar")fixture.balances.runar+=body.amount;
   if(body.action==="ban_permanent"){fixture.suspended=true;fixture.suspension={permanent:true,until:Date.UTC(9999,11,31),reason:body.reason};}
   if(body.action==="unsuspend"){fixture.suspended=false;fixture.suspension=null;}
   return res({ok:true,action:body.action});
  }
  return res({},404);
 }
 }}));
let browser;
try{await mf.ready;
 const registry=sessionRegistry(await mf.getDurableObjectNamespace("ADMIN_SESSIONS"));
 async function auth(email){const jti=randomBytes(32).toString("base64url");await registry.issue(jti,Date.now()+600000,email);return "__Host-arcana_admin_session="+await new SignJWT({email,sub:email,jti}).setProtectedHeader({alg:"HS256"}).setIssuer(origin).setAudience("arcana-admin-session").setIssuedAt().setExpirationTime("10m").sign(new TextEncoder().encode(secret));}
 const co=await auth(owner),cm=await auth(mod),cs=await auth(support),ca=await auth(analyst);
 const request=(p,who,body,extra={})=>mf.dispatchFetch(origin+p,{method:body?"POST":"GET",headers:{...(who?{Cookie:who}:{}),...(body?{Origin:origin,"Content-Type":"application/json"}:{}),...extra},...(body?{body:JSON.stringify(body)}:{})});
 const command={requestId:randomUUID(),action:"adjust_runar",ref,amount:1,reason:"Fixture test"};
 if(["closed","read-only","collision"].includes(policy)){
  const cmd={...command,ref:prodRef},headers={"X-Arcana-Confirm-Environment":"production","X-Arcana-Confirm-Target":prodRef};
  const cap=await request(path+"?op=capabilities&environment=production",co);
  assert.equal(cap.status,policy==="read-only"?200:503);
  if(policy==="read-only"){const data=await cap.json();assert.equal(data.readOnly,true);assert.deepEqual(data.capabilities,{});}
  assert.equal((await request(path+"?environment=production",co,cmd,headers)).status,policy==="read-only"?403:503);
  if(policy==="collision")assert.equal((await request(path+"?op=capabilities&environment=staging",co)).status,503);
  assert.equal(prodOps.length,0);assert.equal(mutations.length,0);console.log("PASS isolated official policy: "+policy);
 }else{
 assert.equal((await request(path+"?op=players",undefined)).status,403);
 assert.equal((await request(path+"?op=players",ca)).status,403);
 assert.equal((await request(path+"?op=players",cs)).status,403);
 assert.equal((await request(path,cm,command)).status,403);
 assert.equal((await request(path,cs,{...command,action:"kick",amount:undefined})).status,403);
 assert.equal((await request(path,co,command,{Origin:"https://wrong.invalid"})).status,403);
 assert.equal((await request(path,co,{...command,ref:accountKey})).status,400);
 assert.equal((await request(path,co,{...command,environment:"production"})).status,400);
 assert.equal((await request(path+"?op=players&op=audit",co)).status,400);
 assert.equal((await request(path+"?op=players&q=mail@example.test",co)).status,400);
 marker=false;assert.equal((await request(path+"?op=players",co)).status,503);marker=true;
 offline=true;assert.equal((await request(path+"?op=players",co)).status,503);offline=false;
 const prodCmd={...command,ref:prodRef},prodPath=path+"?environment=production",confirm={"X-Arcana-Confirm-Environment":"production","X-Arcana-Confirm-Target":prodRef};
 assert.equal((await request(prodPath,co,prodCmd)).status,400);prodReadOnly=true;assert.equal((await request(prodPath,co,prodCmd,confirm)).status,503);prodReadOnly=false;
 prodMarker="playable-test";assert.equal((await request(prodPath,co,prodCmd,confirm)).status,503);prodMarker="production";assert.equal(prodOps.length,0);
 assert.equal(mutations.length,0);
 browser=await chromium.launch({channel:"chrome",headless:true,args:["--mute-audio"]});
 async function pageFor(cookie,viewport){const context=await browser.newContext({viewport});await context.addCookies([{name:cookie.split("=")[0],value:cookie.split("=")[1],url:origin,httpOnly:true,secure:true,sameSite:"Lax"}]);const page=await context.newPage(),errors=[];page.setDefaultTimeout(18000);page.on("pageerror",e=>errors.push(e.message));await context.route("**/*",async route=>{const q=route.request(),u=new URL(q.url());if(!["http:","https:"].includes(u.protocol))return route.continue();if(u.origin!==origin)return route.abort();const r=await mf.dispatchFetch(u.href,{method:q.method(),headers:await q.allHeaders(),redirect:"manual",...(q.postDataBuffer()?{body:q.postDataBuffer()}:{})});const h=Object.fromEntries(r.headers);delete h["content-encoding"];delete h["content-length"];await route.fulfill({status:r.status,headers:h,body:Buffer.from(await r.arrayBuffer())});});await page.goto(origin+"/admin");return {page,context,errors};}
 const {page,context,errors}=await pageFor(co,{width:1365,height:920});
 await page.getByRole("button",{name:"Jogadores",exact:true}).click();await page.getByRole("tab",{name:"Homologação",exact:true}).waitFor();await page.getByText("HOMOLOGAÇÃO JOGÁVEL · operações auditadas apenas no teste.",{exact:false}).waitFor();assert.equal(await page.locator(".metric-value").first().innerText(),"2");await page.getByRole("button",{name:"Abrir Sem personagem"}).click();await page.getByRole("dialog").waitFor();await page.getByLabel("Ação",{exact:true}).waitFor();assert.equal(await page.locator("option[value=grant_item],option[value=adjust_runar]").count(),0);assert.equal(await page.locator("option[value=ban_permanent]").count(),1);await page.getByRole("button",{name:"Fechar jogador do teste"}).click();
 await page.getByRole("button",{name:"Abrir Control QA"}).click();await page.getByRole("dialog").waitFor();await page.getByRole("heading",{name:"Perfil da conta"}).waitFor();await page.getByText("82 RUNAR · 10 ARCANA").waitFor();
 async function apply(action){
  await page.getByLabel("Ação",{exact:true}).selectOption(action);if(action==="grant_item"){await page.getByLabel("Item",{exact:true}).selectOption("potion_hp");await page.getByLabel("Quantidade (1–100)").fill("2");}
  if(action==="adjust_runar")await page.getByLabel("Variação do saldo (negativa para retirar)").fill("10");
  await page.getByLabel("Justificativa (obrigatória)").fill("Fixture control reason");
  const old=mutations.length;await page.getByRole("button",{name:"Revisar comando"}).click();await page.getByText("Servidor: teste jogável").waitFor();assert.equal(mutations.length,old);
  assert.ok((await page.locator(".command-review").textContent()).includes(accountKey));
  await page.getByRole("button",{name:"Confirmar e aplicar"}).click();await page.getByText("Comando aplicado e registrado",{exact:false}).waitFor();assert.equal(mutations.at(-1).action,action);
 }
 await apply("grant_item");assert.equal(fixture.inventory.potion_hp,7);await apply("adjust_runar");await page.getByText("92 RUNAR · 10 ARCANA").waitFor();await apply("adjust_arcana");await page.getByText("92 RUNAR · 11 ARCANA").waitFor();
 await apply("grant_seal");await apply("socket_seal");await apply("unsocket_seal");await apply("inscribe_rune");await page.getByLabel("Ação",{exact:true}).selectOption("inscribe_rune");await page.waitForFunction(()=>!document.querySelector('select[aria-label="Runa"] option[value="other_rune"]'));await apply("remove_rune");await apply("open_report");await apply("triage_report");assert.equal(reports[0].status,"reviewing");reports[0].status="resolved";await page.getByLabel("Ação",{exact:true}).selectOption("open_report");await page.getByLabel("Ação",{exact:true}).selectOption("triage_report");await page.waitForFunction(()=>{const s=document.querySelector('select[aria-label="Novo estado da denúncia"]');return s?.options.length===1&&s.value==="reviewing";});
 await apply("ban_permanent");await page.getByText("Banimento permanente · Fixture control reason",{exact:true}).waitFor();await apply("unsuspend");await page.getByText("Conta regular",{exact:true}).waitFor();await page.getByRole("button",{name:"Denúncias recebidas",exact:true}).click();await page.getByRole("heading",{name:"Histórico de atendimento",exact:true}).waitFor();await page.getByRole("button",{name:"Sanções",exact:true}).click();
 const out=process.env.ARCANA_STAGE_CONTROL_SCREENSHOTS;if(out){mkdirSync(out,{recursive:true});await page.getByRole("dialog").evaluate(el=>el.scrollTop=0);await page.screenshot({path:join(out,"control-desktop.png"),fullPage:false});}
 await page.setViewportSize({width:390,height:844});await page.waitForFunction(()=>document.querySelector(".sidebar").getBoundingClientRect().right<2);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));if(out){await page.getByRole("dialog").evaluate(el=>el.scrollTop=0);await page.screenshot({path:join(out,"control-mobile.png"),fullPage:false,animations:"disabled"});}
 assert.ok(await page.getByRole("dialog").evaluate(el=>el.getBoundingClientRect().width<=innerWidth+2));await page.getByRole("button",{name:"Fechar jogador do teste"}).click();await page.getByRole("dialog").waitFor({state:"hidden"});offline=true;await page.getByRole("button",{name:"Atualizar lista de jogadores"}).click();await page.getByText("Somente leitura. Atualize para conferir a situação mais recente.",{exact:true}).waitFor();await page.getByText("Control QA",{exact:true}).waitFor();assert.equal(await page.getByRole("button",{name:"Abrir Control QA"}).count(),0);await page.getByRole("tab",{name:"Oficial",exact:true}).click();await page.getByRole("button",{name:"Abrir Official Fixture"}).click();assert.equal(await page.getByText("Control QA",{exact:true}).count(),0);
 await page.getByLabel("Ação",{exact:true}).selectOption("adjust_runar");await page.getByLabel("Justificativa (obrigatória)").fill("Ajuste no mock oficial");await page.getByRole("button",{name:"Revisar comando"}).click();assert.equal(await page.getByRole("button",{name:"Confirmar e aplicar"}).isEnabled(),false);
 await page.getByLabel("Para confirmar, digite OFICIAL "+prodKey).fill("OFICIAL "+prodKey);await page.getByRole("button",{name:"Confirmar e aplicar"}).click();await page.getByText("Comando aplicado e registrado",{exact:false}).waitFor();assert.equal(prodOps.length,1);assert.equal(prodOps[0].action,"adjust_runar");
 await page.getByRole("button",{name:"Fechar jogador do oficial"}).click();prodReadOnly=true;await page.getByRole("button",{name:"Atualizar lista de jogadores"}).click();await page.getByText("OFICIAL · somente leitura. Nenhuma alteração habilitada.").waitFor();await page.getByRole("button",{name:"Abrir Official Fixture"}).click();await page.getByRole("heading",{name:"Somente leitura",exact:true}).waitFor();assert.equal(await page.getByRole("button",{name:"Revisar comando"}).count(),0);offline=false;await context.close();assert.deepEqual(errors,[]);
 const mp=await pageFor(cm,{width:1330,height:880});await mp.page.getByRole("button",{name:"Jogadores",exact:true}).click();await mp.page.getByRole("button",{name:"Abrir Control QA"}).click();await mp.page.getByLabel("Ação",{exact:true}).waitFor();assert.equal(await mp.page.locator("option[value=ban_permanent],option[value=grant_item],option[value=adjust_runar]").count(),0);await mp.context.close();assert.deepEqual(mp.errors,[]);
 assert.deepEqual(mutations.map(v=>v.action),["grant_item","adjust_runar","adjust_arcana","grant_seal","socket_seal","unsocket_seal","inscribe_rune","remove_rune","open_report","triage_report","ban_permanent","unsuspend"]);
 console.log("PASS: private Worker desktop/mobile, 12 simulated staging actions and one simulated official action, role/CSRF/ref checks, typed official confirmation and read-only isolation.");
 }
}finally{await browser?.close();await mf.dispose();}
