import "server-only";
import {resolveRole} from "./roles";
import { headers } from "next/headers";
import { allowed, authConfigured, getAuth } from "./auth";

export async function getAdmin(){
 if(!authConfigured()) return null;
 try {
  const session=await getAuth().api.getSession({headers:await headers()});
  if(!session?.user.emailVerified || !allowed(session.user.email)) return null;
  const role=resolveRole(session.user.email,process.env.ADMIN_ROLE_MAP_JSON);
  return role?{name:session.user.name,email:session.user.email.trim().toLowerCase(),role}:null;
 } catch { return null; }
}
