import "server-only";
import {resolveRole} from "./roles";
import {headers} from "next/headers";
import {allowed,authConfigured,getAuth} from "@/lib/auth";
import {accessAdmin,usingAccess} from "./access-session";

export async function getAdmin(){
 try {
  const incoming=await headers();
  if(usingAccess())return await accessAdmin(incoming);
  if(!authConfigured())return null;
  const session=await getAuth().api.getSession({headers:incoming});
  if(!session?.user.emailVerified || !allowed(session.user.email))return null;
  const role=resolveRole(session.user.email,process.env.ADMIN_ROLE_MAP_JSON);
  return role?{name:session.user.name,email:session.user.email.trim().toLowerCase(),role}:null;
 }catch{return null;}
}
