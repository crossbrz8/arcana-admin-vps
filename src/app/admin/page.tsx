import {redirect} from "next/navigation";
import {getAdmin} from "@/lib/guard";
import {getDashboard} from "@/lib/admin-data";
import {Dashboard} from "@/components/dashboard";
import {privateAuthMode} from "@/lib/access-session";
export const dynamic="force-dynamic";
export default async function AdminPage(){
 const admin=await getAdmin();
 if(!admin)redirect("/login");
 return <Dashboard initial={await getDashboard(false,0,admin)} name={admin.name} role={admin.role} accessLogout={privateAuthMode()==="access"} googleLogout={privateAuthMode()==="google"}/>;
}
