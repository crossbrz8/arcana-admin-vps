import test from 'node:test';
import assert from 'node:assert/strict';
import {fetchPlayerDirectory,parsePlayerDirectoryQuery} from '../src/lib/player-directory.mjs';
const now=Date.UTC(2026,11,23,12),token='synthetic-directory-'+ 'z'.repeat(40),query={environment:'staging',offset:0,q:'A_%',status:'all'},ref='a'.repeat(24);
const player={accountKey:ref,name:'Ariel',characterState:'ready',status:'online',level:8,map:'academy'};
const data=(p=[player])=>({schema:1,environment:'staging',registeredTotal:p.length,total:p.length,offset:0,pageSize:50,observedAt:new Date(now).toISOString(),players:p});
const options={now:()=>now,timeoutMs:25};
test('private URL/verified role only, exact query and bounded whitelisted DTO',async()=>{
 const v=await fetchPlayerDirectory(query,{fetch:async r=>{const u=new URL(r.url);assert.equal(u.origin,'https://arcana-directory.internal.invalid');assert.equal(u.pathname,'/v1/players');assert.equal(u.searchParams.get('q'),'A_%');assert.equal(r.headers.get('X-Arcana-Directory-Role'),'moderator');assert.equal(r.headers.get('Authorization'),'Bearer '+token);return Response.json({...data([{...player,raw:'private'}]),secret:token});}},token,'moderator',options);
 assert.equal(v.registeredTotal,1);assert.deepEqual(v.players,[player]);assert.ok(!JSON.stringify(v).includes(token));
 let called=false;const failure=await fetchPlayerDirectory(query,{fetch:()=>{called=true;}},token,'analyst',options);assert.equal(failure.registeredTotal,null);assert.equal(called,false);
});
test('strict query rejects email, wildcard duplication, unknown keys, excessive offset',()=>{
 assert.deepEqual(parsePlayerDirectoryQuery(new URL('https://test?environment=production&status=offline&offset=50&q=A_%25')),{environment:'production',status:'offline',offset:50,q:'A_%'});
 for(const q of ['?environment=qa','?q=a%40b.co','?offset=10001','?offset=-1','?q=A&q=B','?role=owner','?status=bad'])assert.equal(parsePlayerDirectoryQuery(new URL('https://test'+q)),null,q);
});
test('wrong scope, duplicate refs, oversized/malformed/stale responses fail unavailable; valid zero remains zero',async()=>{
 const call=d=>fetchPlayerDirectory(query,{fetch:async()=>Response.json(d)},token,'owner',options);
 assert.equal((await call(data([]))).registeredTotal,0);
 for(const d of [{...data(),environment:'production'},{...data(),offset:50},{...data(),observedAt:new Date(now-31000).toISOString()},data([player,player]),data([{...player,name:'mail@private.co'}]),data([{...player,level:0}]),{...data(),pad:'x'.repeat(70000)}]){
  const v=await call(d);assert.equal(v.state,'unavailable');assert.equal(v.total,null);assert.deepEqual(v.players,[]);
 }
 const unavailable=await fetchPlayerDirectory(query,undefined,token,'owner',options);assert.equal(unavailable.registeredTotal,null);
});
