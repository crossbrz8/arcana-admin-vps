import {authConfigured,stageEnabled} from "@/lib/auth";
import {Login} from "@/components/login";
import {usingAccess,privateConfigured} from "@/lib/access-session";
import {getAdmin} from "@/lib/guard";
import {redirect} from "next/navigation";
export const dynamic="force-dynamic";
export default async function LoginPage(){
 if(usingAccess()){
  if(await getAdmin())redirect("/admin");
  return <main className="login-screen"><section className="login-card"><div className="eyebrow">ARCANA / CONTROL</div><h1>Acesso restrito</h1><p>{privateConfigured()?"Use o domínio privado autorizado pela equipe no Cloudflare Access. A autorização do painel exige uma identidade verificada e um papel cadastrado.":"A configuração de acesso privado não está completa. O painel e as operações permanecem bloqueados."}</p><small>CONTROLE DE ACESSO · SESSÕES SEGURAS</small></section></main>;
 }
 return <Login configured={authConfigured()} staging={stageEnabled()}/>;
}
