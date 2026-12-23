import {z} from "zod";
const n=z.number().nonnegative(),maybe=n.nullable(),text=z.string(),count=n.int();
export const healthContract=z.object({
 thresholdConfigInvalid:z.boolean().optional(),status:z.enum(["healthy","degraded","critical","idle","unknown"]),checkedAt:text,processStartedAt:text,lastTickAt:text.nullable(),
 tick:z.object({targetMs:maybe,samples:count,p50:maybe,p95:maybe,max:maybe,intervalP95:maybe,overrunRate:maybe}),
 network:z.object({probes:count,answered:count,timedOut:count,unansweredRate:maybe,rttP50:maybe,rttP95:maybe,rttMax:maybe,jitterP95:maybe}),
 capacity:z.object({sessions:count,players:count,limit:maybe,utilization:maybe,reconnecting:count,awaitingCharacter:count}),
 maps:z.array(z.object({id:text,players:count})),versions:z.array(z.object({version:text,players:count})),
 errors:z.object({partial:z.boolean().optional(),windowMinutes:z.literal(15),errors:count,denials:count,roomFull:count,invalidMessages:count,simulationErrors:count,saveFailures:count}),
 provider:z.object({cpuMs:z.null(),ramBytes:z.null(),status:z.literal("unavailable")}),
 history:z.array(z.object({at:maybe,online:maybe,sessions:maybe,tickP95:maybe,tickMax:maybe,rttP95:maybe,unansweredRate:maybe,errors:maybe}))
});
export type Health=z.infer<typeof healthContract>;
