import test from 'node:test';
import assert from 'node:assert/strict';
import {fetchWorldPresence} from '../src/lib/world-presence.mjs';
const now=Date.UTC(2026,11,23,12),token='synthetic-presence-'+ 'z'.repeat(40);
const dto=(environment='staging',online=1)=>({schema:1,environment,online,capacity:24,observedAt:new Date(now).toISOString()});
const options={now:()=>now,timeoutMs:25};const get=(environment,binding,key=token)=>fetchWorldPresence(environment,binding,key,options);
const binding=(payload,status=200)=>({fetch:async()=>Response.json(payload,{status})});
test('fixed internal URL only; dedicated env identity, token never returned, only whitelisted fields',async()=>{
 const actual=await get('staging',{fetch:async req=>{
  assert.equal(req.url,'https://arcana-presence.internal.invalid/v1/presence');assert.equal(req.method,'GET');
  assert.equal(req.headers.get('Authorization'),'Bearer '+token);assert.equal(req.headers.get('X-Arcana-Presence-Environment'),'staging');assert.equal(req.redirect,'error');
  return Response.json({...dto(),privatePlayer:'not returned',token});
 }});
 assert.deepEqual(actual,{environment:'staging',state:'live',online:1,capacity:24,observedAt:new Date(now).toISOString()});
});
test('real zero is distinct from missing binding, invalid token, failed response or wrong environment',async()=>{
 const zero=await get('production',binding(dto('production',0)));assert.equal(zero.state,'live');assert.equal(zero.online,0);
 const noBind=await get('production',undefined);assert.equal(noBind.state,'unavailable');assert.equal(noBind.online,null);
 for(const b of [binding(dto('staging')),binding(dto('production'),404),binding(dto('production'),403),binding(dto('production'),503),binding({...dto('production'),online:25}),binding({...dto('production'),observedAt:new Date(now-31000).toISOString()}),binding({...dto('production'),schema:2})]){
  const s=await get('production',b);assert.deepEqual(s,{environment:'production',state:'unavailable',online:null,capacity:null,observedAt:null});
 }
 let invoked=false;await get('production',{fetch(){invoked=true;}},'short');assert.equal(invoked,false);
});
test('parallel bindings isolate failure, timeout and invalid remote body never retain numeric stale count',async()=>{
 const [staging,production]=await Promise.all([get('staging',binding(dto())),get('production',{fetch(req){return new Promise((_,reject)=>req.signal.addEventListener('abort',()=>reject(Error('slow'))));}})]);
 assert.equal(staging.online,1);assert.equal(production.online,null);
 assert.equal((await get('staging',binding({...dto(),pad:'x'.repeat(2048)}))).state,'unavailable');
 assert.equal((await get('staging',{fetch:async()=>new Response('{"invalid"',{headers:{'Content-Type':'application/json'}})})).online,null);
});
