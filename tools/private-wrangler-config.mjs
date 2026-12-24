// Generate a closed, credential-free Wrangler equivalent of the compiled vinext artifact for offline QA.
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import assert from 'node:assert/strict';
const dir=resolve('.cloudflare/output/v1/workers/default');
const built=JSON.parse(readFileSync(join(dir,'worker.config.json'),'utf8'));
assert.equal(built.name,'arcana-admin');assert.equal(built.workersDev,false);assert.equal(built.previewUrls,false);
assert.equal(built.assets.runWorkerFirst,true);
assert.equal(built.exports.AdminSessions.storage,'sqlite');
assert.equal(built.env.ADMIN_SESSIONS.exportName,'AdminSessions');
assert.equal(built.env.ARCANA_GAME.worker,'project-arcana-admin-qa');
assert.equal(built.env.ARCANA_BETA.worker,'project-arcana-test');
assert.equal(built.env.ARCANA_STAGE_PRESENCE.worker,'project-arcana-test');
assert.equal(built.env.ARCANA_STAGE_CONTROL.worker,'project-arcana-test');
assert.equal(built.env.ARCANA_STAGE_DIRECTORY.worker,'project-arcana-test');
assert.equal(built.env.ARCANA_PROD_DIRECTORY,undefined,'No production player directory by default');
assert.equal(built.env.ARCANA_PROD_PRESENCE,undefined,'Production presence needs separate approval; no binding by default');
assert.equal(built.env.ARCANA_PROD_CONTROL,undefined,'Official control is never installed by the default build');
assert.equal(built.env.PRODUCTION_CONTROL_ENABLED,undefined,'Official commands require a separate activation');
const config={name:built.name,main:'bundle/index.js',compatibility_date:built.compatibilityDate,compatibility_flags:['nodejs_compat'],
 workers_dev:false,preview_urls:false,no_bundle:true,find_additional_modules:true,rules:[{type:'ESModule',globs:['**/*.js'],fallthrough:true}],
 assets:{directory:'assets',binding:'ASSETS',run_worker_first:true,html_handling:'none',not_found_handling:'none'},
 services:[{binding:'ARCANA_GAME',service:built.env.ARCANA_GAME.worker},{binding:'ARCANA_BETA',service:built.env.ARCANA_BETA.worker},{binding:'ARCANA_STAGE_PRESENCE',service:built.env.ARCANA_STAGE_PRESENCE.worker},{binding:'ARCANA_STAGE_DIRECTORY',service:built.env.ARCANA_STAGE_DIRECTORY.worker},{binding:'ARCANA_STAGE_CONTROL',service:built.env.ARCANA_STAGE_CONTROL.worker}],
 durable_objects:{bindings:[{name:'ADMIN_SESSIONS',class_name:'AdminSessions'}]},
 migrations:[{tag:'admin-sessions-v1',new_sqlite_classes:['AdminSessions']}],
 ratelimits:['OAUTH_IP_LIMIT','OAUTH_TOTAL_LIMIT'].map(name=>({name,namespace_id:built.env[name].namespace,simple:built.env[name].simple}))};
const path=join(dir,'wrangler-qa-dry-run.jsonc');writeFileSync(path,JSON.stringify(config,null,2)+'\n');
console.log('Closed offline config generated: .cloudflare/output/v1/workers/default/wrangler-qa-dry-run.jsonc');
