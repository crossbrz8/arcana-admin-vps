import {toNextJsHandler} from "better-auth/next-js";
import {authConfigured,getAuth} from "@/lib/auth";
import {usingAccess} from "@/lib/access-session";
export const runtime="nodejs";
function unavailable(){return Response.json({error:"Admin login not configured"},{status:503,headers:{"Cache-Control":"private, no-store"}});}
export async function GET(req:Request){return !usingAccess()&&authConfigured()?toNextJsHandler(getAuth()).GET(req):unavailable();}
export async function POST(req:Request){
 if(usingAccess()||new URL(req.url).pathname.includes("/sign-up"))return Response.json({error:"Local auth disabled"},{status:403,headers:{"Cache-Control":"private, no-store"}});
 return authConfigured()?toNextJsHandler(getAuth()).POST(req):unavailable();
}
