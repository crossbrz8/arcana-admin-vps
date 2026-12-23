import assert from "node:assert/strict";
import test from "node:test";
import {DatabaseSync} from "node:sqlite";
import {randomUUID} from "node:crypto";
import {mailDigest} from "../src/lib/email/mail-digest.mjs";
import {dispatchLedger} from "../src/lib/email/dispatch-ledger.mjs";
const minute=60000,day=86400000,digest="a".repeat(64);
function setup(){
 const db=new DatabaseSync(":memory:");
 const storage={sql:{exec(sql,...params){const rows=db.prepare(sql).all(...params);return {toArray:()=>rows};}},transactionSync(fn){db.exec("BEGIN");try{const r=fn();db.exec("COMMIT");return r;}catch(error){db.exec("ROLLBACK");throw error;}}};
 const request=async(op,data)=>{const r=await dispatchLedger(new Request("https://fixture.invalid/beta-mail/"+op,{method:"POST",body:JSON.stringify(data)}),storage);return r.ok?await r.json():{status:r.status};};
 return {db,request};
}
test("prepared digest; one-inflight, persisted acceptance, no raw address/link/key",async()=>{
 const {db,request}=setup(),id=randomUUID(),expires=Date.now()+day;
 try{
  assert.equal((await request("claim",{id,digest})).code,"invalid");
  assert.deepEqual(await request("register",{id,digest,expires}),{ok:true});
  assert.deepEqual(await request("register",{id,digest:"b".repeat(64),expires}),{ok:false});
  assert.equal((await request("claim",{id,digest:"b".repeat(64)})).code,"invalid");
  const [one,two]=await Promise.all([request("claim",{id,digest}),request("claim",{id,digest})]);assert.deepEqual([one.code,two.code].sort(),["send","wait"]);
  const leased=one.code==="send"?one:two;
  assert.deepEqual(await request("finish",{id,lease:randomUUID(),state:"provider-accepted"}),{status:409});
  assert.equal((await request("finish",{id,lease:leased.lease,state:"provider-accepted"})).state,"provider-accepted");
  assert.equal((await request("claim",{id,digest})).code,"accepted");
  assert.equal((await request("status",{ids:[id]})).statuses[id].state,"provider-accepted");
  const saved=db.prepare("SELECT * FROM beta_mail").get();assert.equal(saved.digest,digest);assert.equal(saved.claim,null);assert.ok(!Object.keys(saved).some(k=>/email|subject|body|token|key|link/i.test(k)));
 }finally{db.close();}
});
test("uncertainty: retries only after minute and within provider idempotency window",async()=>{
 const {db,request}=setup(),id=randomUUID(),real=Date.now;let now=real();Date.now=()=>now;
 try{
  await request("register",{id,digest,expires:now+3*day});
  let first=await request("claim",{id,digest});assert.equal(first.code,"send");
  assert.equal((await request("status",{ids:[id]})).statuses[id].state,"uncertain");
  assert.equal((await request("finish",{id,lease:first.lease,state:"uncertain"})).state,"uncertain");
  assert.equal((await request("claim",{id,digest})).code,"wait");
  now+=minute+5;let retry=await request("claim",{id,digest});assert.equal(retry.code,"send");assert.equal(retry.priorUncertainty,true);
  assert.deepEqual(await request("finish",{id,lease:first.lease,state:"provider-accepted"}),{status:409});
  now+=23*3600000;assert.equal((await request("claim",{id,digest})).code,"retry-expired");
  now+=3*day;assert.equal((await request("claim",{id,digest})).code,"invalid");
 }finally{Date.now=real;db.close();}
});
test("changed provider credentials cannot retry an uncertain invite",async()=>{
 const {db,request}=setup(),id=randomUUID(),real=Date.now;let now=real();Date.now=()=>now;
 try{
  const originalKey="re_"+randomUUID(),otherKey="re_"+randomUUID();
  const body={from:"Arcana <staging@example.test>",to:["tester@example.test"],subject:"Preview",html:"<p>Fixture</p>",text:"Fixture"};
  const originalDigest=await mailDigest(originalKey,body),rotatedDigest=await mailDigest(otherKey,body),expires=now+day;
  assert.notEqual(originalDigest,rotatedDigest);assert.equal(originalDigest,await mailDigest(originalKey,body));
  assert.equal((await request("register",{id,digest:originalDigest,expires})).ok,true);
  const first=await request("claim",{id,digest:originalDigest});assert.equal(first.code,"send");
  assert.equal((await request("finish",{id,lease:first.lease,state:"uncertain"})).state,"uncertain");
  now+=minute+5;
  // Changing account/key is not authorized even when the sender and entire message are identical.
  assert.equal((await request("claim",{id,digest:rotatedDigest})).code,"invalid");
  assert.equal((await request("register",{id,digest:rotatedDigest,expires})).ok,false);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM beta_mail_attempts").get().n,1);
  assert.deepEqual((await request("status",{ids:[id]})).statuses[id],{state:"uncertain"});
  const serialized=JSON.stringify(db.prepare("SELECT * FROM beta_mail").get());assert.ok(!serialized.includes(originalKey)&&!serialized.includes(otherKey)&&!serialized.includes(body.to[0]));
  assert.equal((await request("claim",{id,digest:originalDigest})).code,"send");
 }finally{Date.now=real;db.close();}
});
test("five attempts/minute and ninety rolling daily maximum, no arbitrary state",async()=>{
 const {db,request}=setup(),real=Date.now;let now=real();Date.now=()=>now;
 try{
  for(let i=0;i<90;i++){
   if(i%5===0)now+=minute+2;
   const id=randomUUID();assert.equal((await request("register",{id,digest,expires:now+day})).ok,true);assert.equal((await request("claim",{id,digest})).code,"send");
   if(i===4){const other=randomUUID();await request("register",{id:other,digest,expires:now+day});assert.equal((await request("claim",{id:other,digest})).code,"limit");}
  }
  now+=minute+2;const overflow=randomUUID();await request("register",{id:overflow,digest,expires:now+day});assert.equal((await request("claim",{id:overflow,digest})).code,"limit");
  now+=day;const next=randomUUID();await request("register",{id:next,digest,expires:now+day});assert.equal((await request("claim",{id:next,digest})).code,"send");
 }finally{Date.now=real;db.close();}
});
