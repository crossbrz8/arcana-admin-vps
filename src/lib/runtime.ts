// Native Next.js runtime. The Cloudflare vinext build substitutes runtime.cloudflare.ts.
export const isCloudflare = false as boolean;
export type GameBinding={fetch(request:Request):Promise<Response>};
export function setting(key:string):string|undefined{return process.env[key];}
export function gameBinding():GameBinding|undefined{return undefined;}
export function directoryBinding(_environment:string):GameBinding|undefined{return undefined;}
export function presenceBinding(_environment:"staging"|"production"):GameBinding|undefined{return undefined;}
export function controlBinding(environment:"staging"|"production"):GameBinding|undefined{return undefined;}
export function betaBinding():GameBinding|undefined{return undefined;}
export function sessionNamespace():unknown{return undefined;}
