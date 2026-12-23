import {stageEnabled} from "@/lib/auth";
import {notFound} from "next/navigation";
import {Dashboard} from "@/components/dashboard";
import {getDashboard} from "@/lib/admin-data";
import {usingAccess} from "@/lib/access-session";
export const dynamic="force-dynamic";
export default async function Preview(){
 if(usingAccess()||stageEnabled()||process.env.ARCANA_PREVIEW!=="1"||process.env.NODE_ENV==="production")notFound();
 return <Dashboard initial={await getDashboard(true)} name="Diretor"/>;
}
