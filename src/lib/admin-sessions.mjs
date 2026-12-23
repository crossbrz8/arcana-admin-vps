import {dispatchLedger} from "./email/dispatch-ledger.mjs";
// Only an internal service binding may reach this namespace. Neither Google tokens nor PII are stored.
const TTL=3600_000, CAP=2048;
const validJti=id=>typeof id==='string'&&/^[a-zA-Z0-9_-]{43}$/.test(id);
const hashed=async id=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(id)))).map(x=>x.toString(16).padStart(2,'0')).join('');
export class AdminSessions {
  constructor(ctx){
    this.storage=ctx.storage;
    this.sql=ctx.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS admin_sessions (id TEXT PRIMARY KEY, expires INTEGER NOT NULL)');
    this.sql.exec('CREATE INDEX IF NOT EXISTS admin_sessions_exp ON admin_sessions(expires)');
  }
  async fetch(request){
    const path=new URL(request.url).pathname;
    if(path.startsWith("/beta-mail/"))return dispatchLedger(request,this.storage);
    if(request.method!=='POST'||!['/issue','/valid','/revoke'].includes(path))return new Response(null,{status:404});
    try{
      const raw=await request.text();if(raw.length>512)return new Response(null,{status:400});
      const {jti,sub,expires}=JSON.parse(raw);if(!validJti(jti)||typeof sub!=="string"||!sub||sub.length>255)return new Response(null,{status:400});
      const id=await hashed(JSON.stringify([jti,sub])),now=Date.now();
      if(path==='/valid'){
        const row=this.sql.exec('SELECT 1 AS valid FROM admin_sessions WHERE id=? AND expires>?',id,now).toArray()[0];
        return Response.json({ok:row?.valid===1});
      }
      if(path==='/revoke'){this.sql.exec('DELETE FROM admin_sessions WHERE id=?',id);return Response.json({ok:true});}
      if(!Number.isSafeInteger(expires)||expires<=now||expires>now+TTL+5000)return new Response(null,{status:400});
      const issued=this.storage.transactionSync(()=>{
        this.sql.exec('DELETE FROM admin_sessions WHERE expires<=?',now);
        const n=this.sql.exec('SELECT COUNT(*) AS n FROM admin_sessions').toArray()[0].n;
        if(n>=CAP)return false;
        const row=this.sql.exec('INSERT OR IGNORE INTO admin_sessions(id,expires) VALUES(?,?) RETURNING id',id,expires).toArray()[0];
        return !!row;
      });
      return Response.json({ok:issued});
    }catch{return new Response(null,{status:503});}
  }
}
export function sessionRegistry(namespace){
  if(typeof namespace?.idFromName!=='function'||typeof namespace?.get!=='function')return null;
  try{
    const stub=namespace.get(namespace.idFromName('arcana-admin-sessions-v1'));
    async function ask(path,payload){
      const r=await stub.fetch(new Request('https://admin-sessions.invalid/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)}));
      if(!r.ok)throw Error('session_registry_unavailable');
      return (await r.json()).ok===true;
    }
    return {issue:(jti,expires,sub)=>ask('issue',{jti,expires,sub}),valid:(jti,sub)=>ask('valid',{jti,sub}),revoke:(jti,sub)=>ask('revoke',{jti,sub})};
  }catch{return null;}
}
