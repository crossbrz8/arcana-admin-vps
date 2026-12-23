import {env} from "cloudflare:workers";
import type {GameBinding} from "./runtime";
const bindings=env as unknown as Record<string,unknown>;
export const isCloudflare=true as boolean;
export function setting(key:string):string|undefined {const value=bindings[key];return typeof value==="string"?value:undefined;}
export function gameBinding():GameBinding|undefined{const value=bindings.ARCANA_GAME as GameBinding|undefined;return value&&typeof value.fetch==="function"?value:undefined;}
