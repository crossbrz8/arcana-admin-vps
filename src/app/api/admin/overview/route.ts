import {getAdmin} from "@/lib/guard";
import {getDashboard} from "@/lib/admin-data";
export const dynamic="force-dynamic";
export async function GET(req:Request){
 const admin=await getAdmin();if(!admin)return Response.json({error:"Forbidden"},{status:403,headers:{"Cache-Control":"no-store"}});
 const offset=Math.max(0,Math.min(1000000,Number(new URL(req.url).searchParams.get("offset"))||0));
 return Response.json(await getDashboard(false,offset,admin),{headers:{"Cache-Control":"private, no-store"}});
}
