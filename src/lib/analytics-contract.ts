import {z} from "zod";import {healthContract} from "./health-contract";
const n=z.number().nonnegative(), fraction=z.number().min(0).max(1).nullable(), currency=z.enum(["RUNAR","ARCANA"]);
/* Explicitly select fields: session history and account keys never belong in aggregate responses. */
export const analyticsContract=z.object({
 health:healthContract.optional(),alertHistory:z.array(z.object({at:z.string(),id:z.string(),state:z.enum(["unknown","ok","warning","critical"]),value:z.number().nullable(),warning:z.number(),critical:z.number(),unit:z.string()})).optional(),
 version:z.literal(1),observedSince:z.string(),timezone:z.literal("UTC"),
 audience:z.object({daily:z.array(z.object({date:z.string(),players:n})).optional(),dau:n,wau:n,mau:n,ccu:n,peak24h:n,reconnects24h:n,partial:z.object({dau:z.boolean(),wau:z.boolean(),mau:z.boolean(),day24h:z.boolean()})}),
 retention:z.object({basis:z.literal("first_observed_play"),cohorts:z.array(z.object({date:z.string(),players:n,d1:fraction,d7:fraction}))}),
 economy:z.object({window:z.literal("today_utc"),coverage:z.enum(["observed","partial","no_ledger_observed"]),byCurrency:z.array(z.object({currency,sources:n,sinks:n,net:z.number(),transactions:n})),breakdown:z.array(z.object({currency,reason:z.string(),source:z.string(),sources:n,sinks:n,transactions:n})),ledgerGaps:n,unattributedSaves:n}),
 alerts:z.array(z.object({id:z.string(),state:z.enum(["unknown","ok","warning","critical"]),value:z.number().nullable(),unit:z.string(),warning:z.number(),critical:z.number()}))
});
export type Analytics=z.infer<typeof analyticsContract>;