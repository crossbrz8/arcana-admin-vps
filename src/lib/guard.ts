import "server-only";
import { headers } from "next/headers";
import { allowed, authConfigured, getAuth } from "./auth";

export async function getAdmin(){
 if(!authConfigured()) return null;
 try {
  const session=await getAuth().api.getSession({headers:await headers()});
  if(!session?.user.emailVerified || !allowed(session.user.email)) return null;
  return {name:session.user.name,email:session.user.email};
 } catch { return null; }
}
