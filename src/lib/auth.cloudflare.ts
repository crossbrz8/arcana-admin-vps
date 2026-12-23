// Better Auth's native SQLite adapter is deliberately excluded from Workers.
import type {getAuth as getLocalAuth} from "./auth";
export const stageEnabled=()=>false;
export const authConfigured=()=>false;
export const allowed=(_email:string)=>false;
export const getAuth:typeof getLocalAuth=()=>{throw Error("Local Better Auth is disabled in the Access deployment.");};
