import {env} from "cloudflare:workers";
import type {GameBinding} from "./runtime";
const bindings=env as unknown as Record<string,unknown>;
export const isCloudflare=true as boolean;
export function setting(key:string):string|undefined {const value=bindings[key];return typeof value==="string"?value:undefined;}
export function directoryBinding(environment:string):GameBinding|undefined{if(!["staging","production"].includes(environment))return undefined;const b=bindings[environment==="staging"?"ARCANA_STAGE_DIRECTORY":"ARCANA_PROD_DIRECTORY"] as GameBinding|undefined;return b&&typeof b.fetch==="function"?b:undefined;}
export function presenceBinding(environment:"staging"|"production"):GameBinding|undefined{const value=bindings[environment==="staging"?"ARCANA_STAGE_PRESENCE":"ARCANA_PROD_PRESENCE"] as GameBinding|undefined;return value&&typeof value.fetch==="function"?value:undefined;}
export function controlBinding(environment:"staging"|"production"):GameBinding|undefined{if(environment!=="staging"&&environment!=="production")return undefined;const b=bindings[environment==="staging"?"ARCANA_STAGE_CONTROL":"ARCANA_PROD_CONTROL"] as GameBinding|undefined;return b&&typeof b.fetch==="function"?b:undefined;}
export function betaBinding():GameBinding|undefined{const b=bindings.ARCANA_BETA as GameBinding|undefined;return b&&typeof b.fetch==="function"?b:undefined;}
export function sessionNamespace():unknown{return bindings.ADMIN_SESSIONS;}
export function gameBinding():GameBinding|undefined{const value=bindings.ARCANA_GAME as GameBinding|undefined;return value&&typeof value.fetch==="function"?value:undefined;}
