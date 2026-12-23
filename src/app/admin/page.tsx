import { redirect } from "next/navigation";
import { getAdmin } from "@/lib/guard";
import { getDashboard } from "@/lib/admin-data";
import { Dashboard } from "@/components/dashboard";
export const dynamic="force-dynamic";
export default async function AdminPage(){
 const admin=await getAdmin();
 if(!admin) redirect("/login");
 return <Dashboard initial={await getDashboard()} name={admin.name}/>;
}
