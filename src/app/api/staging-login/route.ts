import { stageEnabled,getAuth } from "@/lib/auth";
export const runtime="nodejs";
export async function POST(req:Request){
 if(!stageEnabled()||req.headers.get("origin")!==new URL(process.env.BETTER_AUTH_URL!).origin)return Response.json({error:"Forbidden"},{status:403});
 // Fixture identity; never enabled in production or against any remote game host.
 return getAuth().api.signInEmail({body:{email:"admin@arcana.test",password:process.env.ADMIN_STAGE_PASSWORD!,rememberMe:false},headers:req.headers,asResponse:true});
}
