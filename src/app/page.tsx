import { redirect } from "next/navigation";
import { stageEnabled } from "@/lib/auth";
export const dynamic="force-dynamic";
export default function Home(){redirect(!stageEnabled()&&process.env.ARCANA_PREVIEW==="1"&&process.env.NODE_ENV!=="production"?"/preview":"/admin");}