import {defineConfig} from "vite";
import vinext from "vinext";
import {cloudflare} from "@cloudflare/vite-plugin";
import {fileURLToPath} from "node:url";

export default defineConfig({
 resolve:{alias:[
  {find:"@/lib/runtime",replacement:fileURLToPath(new URL("./src/lib/runtime.cloudflare.ts",import.meta.url))},
  {find:"@/lib/auth",replacement:fileURLToPath(new URL("./src/lib/auth.cloudflare.ts",import.meta.url))}
 ]},
 plugins:[vinext(),cloudflare({viteEnvironment:{name:"rsc",childEnvironments:["ssr"]}})]
});
