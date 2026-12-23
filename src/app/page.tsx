import {redirect} from "next/navigation";
import {stageEnabled} from "@/lib/auth";
import {usingAccess} from "@/lib/access-session";
export const dynamic="force-dynamic";
export default function Home(){redirect(!usingAccess()&&!stageEnabled()&&process.env.ARCANA_PREVIEW==="1"&&process.env.NODE_ENV!=="production"?"/preview":"/admin");}
