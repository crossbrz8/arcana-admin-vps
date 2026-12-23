import { authConfigured,stageEnabled } from "@/lib/auth";
import { Login } from "@/components/login";
export const dynamic="force-dynamic";
export default function LoginPage(){return <Login configured={authConfigured()} staging={stageEnabled()}/>;}
