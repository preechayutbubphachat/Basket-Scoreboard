import { z } from "zod";

const criterion = z.enum(["POINT_DIFFERENCE", "POINTS_FOR"]);
const rankingPolicy = z
  .array(criterion)
  .max(2)
  .refine((value) => new Set(value).size === value.length, "Duplicate tiebreak criterion");

export type LocalRankingCriterion = z.infer<typeof criterion>;

export type LocalRankingRow = {
  wins: number;
  pointDifferential: number;
  pointsFor: number;
};

export function parseLocalRankingPolicy(input: unknown): LocalRankingCriterion[] {
  return input === undefined ? ["POINT_DIFFERENCE", "POINTS_FOR"] : rankingPolicy.parse(input);
}

export function compareLocalRanking(
  a: LocalRankingRow,
  b: LocalRankingRow,
  policy: LocalRankingCriterion[]
): number {
  const win = b.wins - a.wins;
  if (win) return win;
  for (const key of policy) {
    const diff =
      key === "POINT_DIFFERENCE"
        ? b.pointDifferential - a.pointDifferential
        : b.pointsFor - a.pointsFor;
    if (diff) return diff;
  }
  return 0;
}

export function localRankingKey(row: LocalRankingRow, policy: LocalRankingCriterion[]): string {
  return JSON.stringify([
    row.wins,
    ...policy.map((key) =>
      key === "POINT_DIFFERENCE" ? row.pointDifferential : row.pointsFor
    )
  ]);
}
