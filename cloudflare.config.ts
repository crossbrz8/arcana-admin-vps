import {bindings,exports as workerExports,defineConfig,defineWorker} from "cf/config";
// Default is private. Local-build-only switch removes the service binding, never enables mock data or login.
const noLocalBinding=process.env.ARCANA_VINEXT_LOCAL_TEST==="1";
export default defineConfig({
 worker:defineWorker({
  name:"arcana-admin",
  entrypoint:"./src/worker-entry.ts",
  compatibilityDate:"2026-12-23",
  workersDev:false,
  previewUrls:false,
  exports:{AdminSessions:workerExports.durableObject({storage:"sqlite"})},
  // Access policy must be configured on the custom hostname before it is attached.
  assets:{htmlHandling:"none",notFoundHandling:"none",runWorkerFirst:true},
  env:{
   ASSETS:bindings.assets(),
   ADMIN_SESSIONS:bindings.durableObject({worker:"arcana-admin",exportName:"AdminSessions"}),
   OAUTH_IP_LIMIT:bindings.rateLimit({namespace:"64321",simple:{limit:10,period:60}}),
   OAUTH_TOTAL_LIMIT:bindings.rateLimit({namespace:"64322",simple:{limit:60,period:60}}),
   ...(!noLocalBinding?{ARCANA_STAGE_CONTROL:bindings.worker({worker:"project-arcana-test",dev:{remote:false}}),ARCANA_STAGE_DIRECTORY:bindings.worker({worker:"project-arcana-test",dev:{remote:false}}),ARCANA_STAGE_PRESENCE:bindings.worker({worker:"project-arcana-test",dev:{remote:false}}),ARCANA_BETA:bindings.worker({worker:"project-arcana-test",dev:{remote:false}}),ARCANA_GAME:bindings.worker({worker:"project-arcana-admin-qa",dev:{remote:false}})}:{})
  },
 }),
});
