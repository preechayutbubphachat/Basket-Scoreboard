import {
  fiba3x3LocalDefaults,
  localManualRulesSchema,
  type LocalManualRules
} from "@basket-scoreboard/api-contracts";
import { canUseLocalManualRoster } from "../rosters/localManualRoster.js";

type EnvLike = Record<string, string | undefined>;

export function resolveExperimentalTournamentRules(
  metadata: unknown,
  env: EnvLike = process.env
): LocalManualRules | null {
  if (
    env.LOCAL_MANUAL_EXPERIMENTAL_RULES !== "true" ||
    !canUseLocalManualRoster(env, { smokeTest: true })
  ) {
    return null;
  }
  if (!metadata || typeof metadata !== "object" || !("localRulesDraft" in metadata)) {
    return null;
  }
  return localManualRulesSchema.parse(
    (metadata as { localRulesDraft: unknown }).localRulesDraft
  );
}

export function resolveTournamentMatchRules(
  metadata: unknown,
  env: EnvLike = process.env
): LocalManualRules | null {
  const draftedRules = resolveExperimentalTournamentRules(metadata, env);
  if (draftedRules) return draftedRules;
  if (
    env.LOCAL_MANUAL_EXPERIMENTAL_RULES !== "true" ||
    !canUseLocalManualRoster(env, { smokeTest: true })
  ) {
    return null;
  }
  if (!metadata || typeof metadata !== "object") return null;
  const formatConfig = (metadata as { formatConfig?: unknown }).formatConfig;
  if (!formatConfig || typeof formatConfig !== "object") return null;
  const config = formatConfig as { gameType?: string; customMatchPreset?: string };
  if (config.gameType !== "3x3" || config.customMatchPreset !== "FIBA_3X3") return null;
  return localManualRulesSchema.parse(fiba3x3LocalDefaults);
}

export function localStarterCount(input: unknown): number {
  return localManualRulesSchema.parse(input).playersPerTeam;
}

export function localScoreOptions(input: unknown): number[] {
  const rules = localManualRulesSchema.parse(input);
  return Array.from(new Set([1, ...rules.fieldGoalPoints])).sort((a, b) => a - b);
}

export function localTeamFoulPenalty(
  projection: {
    localManualRules?: LocalManualRules | null;
    teamFouls: { home: number; away: number };
  },
  side: "HOME" | "AWAY"
): boolean {
  return Boolean(
    projection.localManualRules &&
      projection.teamFouls[side === "HOME" ? "home" : "away"] >=
        projection.localManualRules.teamFoulPenaltyStartsAt
  );
}

export function isAllowedShotClockReset(
  resetToMs: number,
  input: unknown,
  env: EnvLike = process.env
): boolean {
  if (input === undefined) return resetToMs === 24000 || resetToMs === 14000;
  if (
    env.LOCAL_MANUAL_EXPERIMENTAL_RULES !== "true" ||
    !canUseLocalManualRoster(env, { smokeTest: true })
  ) {
    return false;
  }
  const parsed = localManualRulesSchema.safeParse(input);
  if (!parsed.success) return false;
  return (
    resetToMs === parsed.data.shotClockSeconds * 1000 ||
    resetToMs === (parsed.data.shotClockResetSeconds ?? parsed.data.shotClockSeconds) * 1000
  );
}

export function isAllowedClockSet(
  kind: "game" | "shot",
  remainingMs: number,
  input: unknown,
  overtimeDurationMs: number,
  periodType: string,
  env: EnvLike = process.env
): boolean {
  if (!Number.isSafeInteger(remainingMs) || remainingMs < 0) return false;
  if (input === undefined) return remainingMs <= (kind === "game" ? 600000 : 24000);
  if (
    env.LOCAL_MANUAL_EXPERIMENTAL_RULES !== "true" ||
    !canUseLocalManualRoster(env, { smokeTest: true })
  ) {
    return false;
  }
  const parsed = localManualRulesSchema.safeParse(input);
  if (!parsed.success) return false;
  const rules = parsed.data;
  const maximum =
    kind === "shot"
      ? Math.max(rules.shotClockSeconds, rules.shotClockResetSeconds ?? rules.shotClockSeconds) *
        1000
      : periodType === "OVERTIME"
        ? overtimeDurationMs
        : rules.periodSeconds * 1000;
  return remainingMs <= maximum;
}

export function localMatchOutcome(
  input: unknown,
  state: {
    periodType: string;
    home: number;
    away: number;
    overtimeStartHome: number | null;
    overtimeStartAway: number | null;
  }
): { winner: "HOME" | "AWAY"; reason: "TARGET" | "OVERTIME_TARGET" } | null {
  const rules = localManualRulesSchema.parse(input);
  if (![state.home, state.away].every((value) => Number.isSafeInteger(value) && value >= 0)) {
    throw new Error("Invalid score");
  }
  if (
    state.periodType === "REGULATION" &&
    rules.targetScore !== null &&
    Math.max(state.home, state.away) >= rules.targetScore &&
    state.home !== state.away
  ) {
    return { winner: state.home > state.away ? "HOME" : "AWAY", reason: "TARGET" };
  }
  if (state.periodType === "OVERTIME" && rules.overtimeTargetPoints !== null) {
    if (
      state.overtimeStartHome === null ||
      state.overtimeStartAway === null ||
      state.overtimeStartHome !== state.overtimeStartAway ||
      state.home < state.overtimeStartHome ||
      state.away < state.overtimeStartAway
    ) {
      throw new Error("Invalid overtime starting score");
    }
    const homePoints = state.home - state.overtimeStartHome;
    const awayPoints = state.away - state.overtimeStartAway;
    if (
      Math.max(homePoints, awayPoints) >= rules.overtimeTargetPoints &&
      homePoints !== awayPoints
    ) {
      return {
        winner: homePoints > awayPoints ? "HOME" : "AWAY",
        reason: "OVERTIME_TARGET"
      };
    }
  }
  return null;
}

export function resolveLocalMatchScoreOutcome(
  projection: {
    localManualRules?: LocalManualRules | null;
    periodType: string;
    homeScore: number;
    awayScore: number;
    localOvertimeStartScore?: { home: number; away: number } | null;
  },
  teamSide: "HOME" | "AWAY",
  points: number
) {
  if (!projection.localManualRules) return null;
  return localMatchOutcome(projection.localManualRules, {
    periodType: projection.periodType,
    home: projection.homeScore + (teamSide === "HOME" ? points : 0),
    away: projection.awayScore + (teamSide === "AWAY" ? points : 0),
    overtimeStartHome: projection.localOvertimeStartScore?.home ?? null,
    overtimeStartAway: projection.localOvertimeStartScore?.away ?? null
  });
}
