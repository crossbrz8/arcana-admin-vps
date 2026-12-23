export const roles = ["owner", "moderator", "support", "analyst"] as const;
export type Role = typeof roles[number];
export const roleNames:Record<Role,string> = {owner:"Responsável",moderator:"Moderação",support:"Suporte",analyst:"Análise"};
const all = [...roles];
const staff:Role[] = ["owner","moderator"];
const support:Role[] = [...staff,"support"];
export const grants = {
  overview:all, analytics:["owner","moderator","analyst"], players:support, reports:support,
  ops:staff, audit:staff, moderate:staff, economy:["owner"], announce:staff
} satisfies Record<string,Role[]>;
export type Permission=keyof typeof grants;
export function can(role:Role|null,permission:Permission){return role!==null&&(grants[permission] as Role[]).includes(role);}
export function resolveRole(email:string,mapping:string|undefined):Role|null{
 try{const map:unknown=JSON.parse(mapping??"{}");if(!map||typeof map!=="object"||Array.isArray(map))return null;
 const key=email.trim().toLowerCase(); const value=Object.hasOwn(map,key)?(map as Record<string,unknown>)[key]:null;
 return roles.includes(value as Role)?value as Role:null;
 }catch{return null;}
}
export function commandPermission(action:string):Permission|null{
 if(action==="announce")return "announce";if(["grant_item","adjust_zeny","adjust_runar"].includes(action))return "economy";
 return ["kick","suspend","unsuspend"].includes(action)?"moderate":null;
}