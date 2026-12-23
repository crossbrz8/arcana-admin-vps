import {loadEnvFile} from "node:process";
import {DatabaseSync} from "node:sqlite";
loadEnvFile(".env.local");
process.env.NODE_ENV="development";process.env.ADMIN_BOOTSTRAP="1";
const {getAuth,stageEnabled}=await import("../src/lib/auth.ts");
if(!stageEnabled()||process.env.ADMIN_DB_PATH!=="admin-staging.sqlite")throw Error("Must use local staging database");
const {getMigrations}=await import("better-auth/db/migration");
const {runMigrations}=await getMigrations(getAuth().options);await runMigrations();
const db=new DatabaseSync("admin-staging.sqlite");
if(!db.prepare("SELECT id FROM user WHERE email=?").get("admin@arcana.test")){
 await getAuth().api.signUpEmail({body:{email:"admin@arcana.test",password:process.env.ADMIN_STAGE_PASSWORD,name:"Diretor · Homologação"}});
 db.prepare("UPDATE user SET emailVerified=1 WHERE email=?").run("admin@arcana.test");
}
db.close();console.log("Staging administrator ready.");
