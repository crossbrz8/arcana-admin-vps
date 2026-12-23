import {z} from "zod";
export const statuses=["open","reviewing","resolved","dismissed"] as const;
export const statusLabels={open:"Aberta",reviewing:"Em análise",resolved:"Resolvida",dismissed:"Arquivada"} as const;
export const categoryLabels:Record<string,string>={harassment:"Assédio",cheating:"Trapaça",spam:"Spam",inappropriate_name:"Nome impróprio",other:"Outro"};
export const actionLabels={set_status:"Alterar situação",add_note:"Adicionar nota",mute:"Silenciar chat",unmute:"Remover silêncio"} as const;
export const reportRow=z.object({id:z.uuid(),category:z.string(),status:z.enum(statuses),createdAt:z.string(),updatedAt:z.string(),subjectKey:z.string(),reporterKey:z.string()});
export const reports=z.object({reports:z.array(reportRow),total:z.number().int().nonnegative(),offset:z.number().int().nonnegative()});
export const reportDetail=z.object({report:reportRow.extend({subjectRef:z.string().optional(),mutedUntil:z.string().nullable(),description:z.string().max(1500).optional()}),totalHistory:z.number().int().nonnegative(),history:z.array(z.object({at:z.string(),action:z.string(),actor:z.string(),reason:z.string(),status:z.enum(statuses).nullish(),hours:z.number().nullish()}))});
const base={requestId:z.uuid(),reportId:z.uuid(),reason:z.string().trim().min(6).max(200)};
export const moderationInput=z.discriminatedUnion("action",[
 z.strictObject({...base,action:z.literal("set_status"),status:z.enum(statuses),expectedStatus:z.enum(statuses)}),
 z.strictObject({...base,action:z.literal("add_note")}),z.strictObject({...base,action:z.literal("mute"),hours:z.number().int().min(1).max(168)}),
 z.strictObject({...base,action:z.literal("unmute")})]);
