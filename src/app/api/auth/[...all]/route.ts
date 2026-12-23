import { toNextJsHandler } from "better-auth/next-js";
import { authConfigured,getAuth } from "@/lib/auth";
export const runtime="nodejs";
function unavailable(){return Response.json({error:"Admin login not configured"},{status:503});}
export async function GET(req:Request){return authConfigured()?toNextJsHandler(getAuth()).GET(req):unavailable();}
export async function POST(req:Request){
 if(new URL(req.url).pathname.includes("/sign-up"))return Response.json({error:"Sign-up disabled"},{status:403});
 return authConfigured()?toNextJsHandler(getAuth()).POST(req):unavailable();
}
