// Private DO instance dedicated to playtest mail; only hashes, times and delivery status are stored.
// A raw invite link, recipient email address, content and provider credentials never enter this ledger.
const DAY=86400000,WINDOW=23*3600000,RETRY=60000,MAX=5000;
const uuid=v=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const digest=v=>typeof v==="string"&&/^[a-f0-9]{64}$/.test(v);
const fail=(s=400)=>new Response(null,{status:s});
export async function dispatchLedger(request,storage){
 const op=new URL(request.url).pathname.split("/").at(-1);
 if(request.method!=="POST"||!["register","claim","finish","status"].includes(op))return fail(404);
 try{
  const raw=await request.text();if(raw.length>12000)return fail(413);
  const data=JSON.parse(raw),now=Date.now(),sql=storage.sql;
  sql.exec(`CREATE TABLE IF NOT EXISTS beta_mail(id TEXT PRIMARY KEY,digest TEXT NOT NULL,expires INTEGER NOT NULL,state TEXT NOT NULL,first_attempt INTEGER,last_attempt INTEGER,claim TEXT,accepted INTEGER)`);
  sql.exec("CREATE TABLE IF NOT EXISTS beta_mail_attempts(at INTEGER NOT NULL)");
  sql.exec("CREATE INDEX IF NOT EXISTS beta_mail_attempts_at ON beta_mail_attempts(at)");
  sql.exec("CREATE INDEX IF NOT EXISTS beta_mail_expires ON beta_mail(expires)");
  return storage.transactionSync(()=>{
   sql.exec("DELETE FROM beta_mail WHERE expires<=?",now-DAY*30);
   sql.exec("DELETE FROM beta_mail_attempts WHERE at<=?",now-DAY);
   const get=id=>sql.exec("SELECT * FROM beta_mail WHERE id=?",id).toArray()[0];
   const status=row=>row?{state:row.state==="pending"?"uncertain":row.state,...(row.accepted?{acceptedAt:new Date(row.accepted).toISOString()}:{})}:{state:"not-requested"};
   const ok=v=>Response.json(v);
   if(op==="status"){
    if(!Array.isArray(data.ids)||data.ids.length>200||!data.ids.every(uuid))return fail();
    return ok({statuses:Object.fromEntries(data.ids.map(id=>[id,status(get(id))]))});
   }
   if(!uuid(data.id))return fail();
   const row=get(data.id);
   if(op==="register"){
    if(!digest(data.digest)||!Number.isSafeInteger(data.expires)||data.expires<=now||data.expires>now+3*DAY+10000)return fail();
    if(row)return ok({ok:row.digest===data.digest&&row.expires===data.expires});
    if(sql.exec("SELECT COUNT(*) AS n FROM beta_mail").toArray()[0].n>=MAX)return ok({ok:false});
    sql.exec("INSERT INTO beta_mail(id,digest,expires,state) VALUES(?,?,?,'not-requested')",data.id,data.digest,data.expires);
    return ok({ok:true});
   }
   if(op==="claim"){
    if(!row||!digest(data.digest)||row.digest!==data.digest||row.expires<=now)return ok({code:"invalid"});
    if(row.state==="provider-accepted")return ok({code:"accepted",...status(row)});
    if(row.first_attempt!==null&&now-row.first_attempt>=WINDOW)return ok({code:"retry-expired"});
    if(row.last_attempt!==null&&now-row.last_attempt<RETRY)return ok({code:"wait"});
    if(sql.exec("SELECT COUNT(*) AS n FROM beta_mail_attempts").toArray()[0].n>=90||sql.exec("SELECT COUNT(*) AS n FROM beta_mail_attempts WHERE at>?",now-RETRY).toArray()[0].n>=5)return ok({code:"limit"});
    const lease=crypto.randomUUID();
    sql.exec("INSERT INTO beta_mail_attempts(at) VALUES(?)",now);
    sql.exec("UPDATE beta_mail SET state='pending',claim=?,first_attempt=COALESCE(first_attempt,?),last_attempt=? WHERE id=?",lease,now,now,data.id);
    return ok({code:"send",lease,priorUncertainty:row.state==="pending"||row.state==="uncertain"});
   }
   if(!row||!uuid(data.lease)||row.claim!==data.lease||row.state!=="pending"||!["provider-accepted","rejected","uncertain"].includes(data.state))return fail(409);
   sql.exec("UPDATE beta_mail SET state=?,claim=NULL,accepted=? WHERE id=?",data.state,data.state==="provider-accepted"?now:null,data.id);
   return ok(status(get(data.id)));
  });
 }catch{return fail(503);}
}
