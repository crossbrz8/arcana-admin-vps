import {test} from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {adminOverview,authorizeAdmin} from "./admin-overview.mjs";
const secret="test-only-secret-never-deploy-abcdefghijklmnopqrstuvwxyz";
const req=(token=secret,method="GET")=>new Request("https://arcana.test/internal/admin/overview",{method,headers:{Authorization:"Bearer "+token}});
function fixture(){
 const db=new DatabaseSync(":memory:"); db.exec("CREATE TABLE players(id TEXT PRIMARY KEY, salt TEXT, digest BLOB, save TEXT, version INTEGER)");
 db.prepare("INSERT INTO players VALUES (?,?,?,?,?)").run("mail:private@example.test","private-salt",new Uint8Array([1,2,3]),JSON.stringify({v:2,name:"Aster",active:"ignis",roster:{ignis:{primary:"fire",base:{level:32},outfit:"flame",seals:{blade:["seal_emberfox"]}}},map:"academy",zeny:100}),1);
 const sql={exec:(stmt)=>({toArray:()=>db.prepare(stmt).all()})}; const game={maxClients:24,sessions:new Map([["test",{id:"mail:private@example.test",player:{}}]])}; return {db,sql,game};
}
test("rejects missing, wrong, weak and non-GET authorization",async()=>{assert.equal(await authorizeAdmin(req("wrong"),secret),false);assert.equal(await authorizeAdmin(req(),"weak"),false);assert.equal(await authorizeAdmin(req(secret,"POST"),secret),false);assert.equal(await authorizeAdmin(req(),secret),true);});
test("returns only read-only sanitized overview, preserves rows",async()=>{const {db,sql,game}=fixture();try{const before=db.prepare("SELECT * FROM players").all();const no=await adminOverview(req("wrong"),secret,sql,game);assert.equal(no.status,403);const ok=await adminOverview(req(),secret,sql,game);assert.equal(ok.status,200);const raw=await ok.text();assert.ok(!raw.includes("private@example.test"));assert.ok(!raw.includes("private-salt"));const data=JSON.parse(raw);assert.deepEqual([data.accounts,data.online,data.capacity,data.zeny],[1,1,24,100]);assert.equal(data.players[0].level,32);assert.equal(data.players[0].seals,1);assert.deepEqual(before,db.prepare("SELECT * FROM players").all());}finally{db.close();}});
