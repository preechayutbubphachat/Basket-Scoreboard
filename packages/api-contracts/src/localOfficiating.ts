import { z } from "zod";

const side = z.enum(["HOME", "AWAY"]);
const possession = z.enum(["HOME", "AWAY", "UNKNOWN"]);

export const localOfficiatingActionSchema = z.discriminatedUnion("kind", [
  z
    .object({
      kind: z.literal("AWARD"),
      teamSide: side,
      attempts: z.number().int().min(1).max(3),
      possessionAfter: possession,
      sourceFoulEventId: z.string().min(1).max(100)
    })
    .strict(),
  z.object({ kind: z.literal("ATTEMPT"), made: z.boolean() }).strict(),
  z.object({ kind: z.literal("CANCEL"), reason: z.string().trim().min(5).max(500) }).strict(),
  z.object({ kind: z.literal("POSSESSION"), teamSide: possession }).strict(),
  z
    .object({
      kind: z.literal("OPPORTUNITY"),
      eligible: z.enum(["HOME", "AWAY", "BOTH", "CLOSED"])
    })
    .strict()
]);

export type LocalOfficiatingAction = z.infer<typeof localOfficiatingActionSchema>;

export const localOfficiatingStateSchema = z
  .object({
    possession,
    timeoutOpportunity: z.enum(["HOME", "AWAY", "BOTH", "CLOSED"]),
    freeThrows: z
      .object({
        teamSide: side,
        remaining: z.number().int().min(1).max(3),
        started: z.boolean().default(false),
        possessionAfter: possession,
        sourceFoulEventId: z.string().min(1).max(100)
      })
      .strict()
      .nullable()
  })
  .strict();

export type LocalOfficiatingState = z.infer<typeof localOfficiatingStateSchema>;
