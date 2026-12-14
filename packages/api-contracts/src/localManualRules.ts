import { z } from "zod";

// Local manual pilot rules. They do not assert governing-body certification.
export const localManualRulesSchema = z
  .object({
    playersPerTeam: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(5)]),
    periodCount: z.number().int().min(1).max(12),
    periodSeconds: z.number().int().min(1).max(3600),
    shotClockSeconds: z.number().int().min(1).max(120),
    shotClockResetSeconds: z.number().int().min(1).max(120).optional(),
    targetScore: z.number().int().min(1).max(999).nullable(),
    overtimeTargetPoints: z.number().int().min(1).max(100).nullable(),
    timeoutsPerTeam: z.number().int().min(0).max(20),
    timeoutHalfQuotas: z
      .object({
        firstHalf: z.number().int().min(0).max(20),
        secondHalf: z.number().int().min(0).max(20),
        overtime: z.number().int().min(0).max(20)
      })
      .strict()
      .optional(),
    timeoutLateFourthQuarter: z
      .object({
        seconds: z.number().int().min(1).max(3600),
        maximum: z.number().int().min(0).max(20)
      })
      .strict()
      .optional(),
    timeoutSeconds: z.number().int().min(1).max(600).optional(),
    fieldGoalPoints: z.tuple([z.number().int().min(1).max(3), z.number().int().min(1).max(3)]),
    standingsTiebreakers: z
      .array(z.enum(["POINT_DIFFERENCE", "POINTS_FOR"]))
      .max(2)
      .refine((value) => new Set(value).size === value.length, "Duplicate tiebreak criterion")
      .optional(),
    teamFoulPenaltyStartsAt: z.number().int().min(1).max(99),
    personalFoulLimit: z.number().int().min(1).max(99).nullable().optional()
  })
  .strict();

export type LocalManualRules = z.infer<typeof localManualRulesSchema>;

// FIBA 3x3 Players Guide, main differences; the competition remains a local trial.
export const fiba3x3LocalDefaults: LocalManualRules = {
  playersPerTeam: 3,
  periodCount: 1,
  periodSeconds: 600,
  shotClockSeconds: 12,
  shotClockResetSeconds: 12,
  targetScore: 21,
  overtimeTargetPoints: 2,
  timeoutsPerTeam: 1,
  timeoutSeconds: 30,
  fieldGoalPoints: [1, 2],
  teamFoulPenaltyStartsAt: 7,
  personalFoulLimit: null
};

export function localPersonalFoulLimitReached(
  rules: Pick<LocalManualRules, "personalFoulLimit"> | null | undefined,
  count: number
): boolean {
  const limit = rules?.personalFoulLimit === undefined ? 5 : rules.personalFoulLimit;
  return limit !== null && count >= limit;
}
