import {stageEnabled,getAuth} from "@/lib/auth";
import {usingAccess} from "@/lib/access-session";
export const runtime="nodejs";
export async function POST(req:Request){
 if(usingAccess()||!stageEnabled()||req.headers.get("origin")!==new URL(process.env.BETTER_AUTH_URL!).origin)return Response.json({error:"Forbidden"},{status:403,headers:{"Cache-Control":"private, no-store"}});
 return getAuth().api.signInEmail({body:{email:"admin@arcana.test",password:process.env.ADMIN_STAGE_PASSWORD!,rememberMe:false},headers:req.headers,asResponse:true});
}
