import { betterAuth } from "better-auth";
import { DatabaseSync } from "node:sqlite";
import { APIError } from "better-auth/api";
const loopback=(value:string|undefined)=>{try{const u=new URL(value??"");return u.protocol==="http:"&&["localhost","127.0.0.1"].includes(u.hostname);}catch{return false;}};
export const stageEnabled=()=>process.env.NODE_ENV==="development"&&process.env.ADMIN_STAGE==="1"&&loopback(process.env.BETTER_AUTH_URL)&&loopback(process.env.ARCANA_ADMIN_API_URL);
export const allowed=(email:string)=>(process.env.ADMIN_EMAILS??"").split(",").map(v=>v.trim().toLowerCase()).filter(Boolean).includes(email.toLowerCase());
export const authConfigured=()=>Boolean((process.env.BETTER_AUTH_SECRET?.length??0)>=32&&process.env.BETTER_AUTH_URL&&process.env.ADMIN_EMAILS&&(stageEnabled()?process.env.ADMIN_STAGE_PASSWORD:process.env.GOOGLE_CLIENT_ID&&process.env.GOOGLE_CLIENT_SECRET));
function buildAuth(){
 if(!authConfigured())throw new Error("Admin authentication is not configured.");
 const staging=stageEnabled(),bootstrap=staging&&process.env.ADMIN_BOOTSTRAP==="1";
 return betterAuth({
  appName:"Arcana Control",secret:process.env.BETTER_AUTH_SECRET!,baseURL:process.env.BETTER_AUTH_URL!,
  database:new DatabaseSync(process.env.ADMIN_DB_PATH??"admin-auth.sqlite"),
  emailAndPassword:{enabled:staging,disableSignUp:!bootstrap},
  socialProviders:staging?{}:{google:{clientId:process.env.GOOGLE_CLIENT_ID!,clientSecret:process.env.GOOGLE_CLIENT_SECRET!,prompt:"select_account"}},
  account:{accountLinking:{enabled:false}},
  session:{expiresIn:60*60*8,updateAge:60*60,cookieCache:{enabled:false}},
  databaseHooks:{user:{create:{before:async(user)=>{
   if(!allowed(user.email)||(!user.emailVerified&&!bootstrap))throw new APIError("FORBIDDEN",{message:"Admin access denied"});
   return {data:user};
  }}}},
  rateLimit:{enabled:true,window:60,max:30}
 });
}
let instance:ReturnType<typeof buildAuth>|undefined;
export const getAuth=()=>instance??=buildAuth();
