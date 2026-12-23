"use client";
import {createAuthClient} from "better-auth/react";
import { ShieldCheck,ArrowRight,Sparkles } from "lucide-react";
import {useState} from "react";
import {useRouter} from "next/navigation";
import {Button} from "@/components/ui/button";
const auth=createAuthClient();
export function Login({configured,staging}:{configured:boolean;staging:boolean}){
 const [error,setError]=useState("");const [pending,setPending]=useState(false);const router=useRouter();
 async function login(){setPending(true);setError("");try{
 if(staging){const res=await fetch("/api/staging-login",{method:"POST"});if(!res.ok)throw Error();router.push("/admin");router.refresh();}
 else {const result=await auth.signIn.social({provider:"google",callbackURL:"/admin"});if(result.error)throw Error();}
 }catch{setError("Não foi possível entrar.");}finally{setPending(false);}}
 return <main className="login-screen"><section className="login-card"><div className="logo-mark"><Sparkles size={22}/></div><div className="eyebrow">ARCANA / CONTROL</div><h1>Portal administrativo</h1><p>{staging?"Ambiente local de homologação, separado da produção. Apenas contas e personagens de teste.":"Área restrita à equipe de operações de Aurelion. Sua conta de jogador não concede acesso."}</p><Button disabled={!configured||pending} className="w-full" onClick={login}>{staging?"Entrar na homologação":"Entrar com Google"} <ArrowRight size={16}/></Button>{!configured&&<p className="login-notice"><ShieldCheck size={17}/> Autenticação independente aguardando a configuração OAuth do administrador.</p>}{error&&<p className="login-notice">{error}</p>}<small>CONTROLE DE ACESSO • SESSÕES SEGURAS</small></section></main>
}
