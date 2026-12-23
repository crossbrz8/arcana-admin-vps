// Run from project root with Node 24+; reads .env.local without printing secrets.
import { loadEnvFile } from "node:process";
try { loadEnvFile(".env.local"); } catch {}
const { getAuth } = await import("../src/lib/auth.ts");
const { getMigrations } = await import("better-auth/db/migration");
const { runMigrations } = await getMigrations(getAuth().options);
await runMigrations();
console.log("Admin authentication database migrated.");