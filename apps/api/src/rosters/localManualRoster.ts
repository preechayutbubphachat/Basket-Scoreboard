type EnvLike = Record<string, string | undefined>;

export function canUseLocalManualRoster(env: EnvLike, metadata: unknown): boolean {
  const localPilot =
    env.NODE_ENV === "development" &&
    env.DATABASE_HOST === "127.0.0.1" &&
    env.DATABASE_PORT === "33119" &&
    env.DATABASE_NAME === "bsb_f1_pilot";

  const localTournamentRules =
    env.NODE_ENV === "development" &&
    env.LOCAL_MANUAL_TOURNAMENT_RULES === "true" &&
    (env.DATABASE_HOST === "localhost" || env.DATABASE_HOST === "127.0.0.1") &&
    env.DATABASE_NAME === "basketball_scoreboard";

  const stagingPilot =
    env.NODE_ENV === "production" &&
    env.LOCAL_MANUAL_STAGING === "true" &&
    env.PUBLIC_BASE_URL === "https://scoreboard-staging.ob-gate.com" &&
    env.DATABASE_HOST === "localhost" &&
    env.DATABASE_PORT === "3306" &&
    env.DATABASE_NAME === "obgate_bsbstaging";

  return (
    ((env.LOCAL_MANUAL_PILOT === "true" && (localPilot || stagingPilot)) || localTournamentRules) &&
    typeof metadata === "object" &&
    metadata !== null &&
    (metadata as { smokeTest?: unknown }).smokeTest === true
  );
}

export function canUseLocalTargetScoreControls(env: EnvLike): boolean {
  return (
    env.NODE_ENV === "development" &&
    env.LOCAL_MANUAL_TARGET_SCORE === "true" &&
    (env.DATABASE_HOST === "localhost" || env.DATABASE_HOST === "127.0.0.1")
  );
}

export function localManualTeamMetadata(env: EnvLike): Record<string, boolean> {
  return canUseLocalManualRoster(env, { smokeTest: true })
    ? { smokeTest: true, localManualPilot: true }
    : {};
}

type RosterProjectionSide = {
  readiness?: { dataReady?: boolean };
  confirmation?: { status?: string; rosterVersion?: unknown };
  rosterVersion?: unknown;
  members?: Array<{ isStarter?: boolean; rosterStatus?: string }>;
};

export function canStartLocalManualMatch(
  env: EnvLike,
  input: {
    requiresExperimentalRules?: boolean;
    homeMetadata: unknown;
    awayMetadata: unknown;
    officialCount: number;
    head: number;
    projectionHead: number;
    requiredStarterCount?: number;
    projection?: { home?: RosterProjectionSide; away?: RosterProjectionSide };
  }
): boolean {
  const valid = (side?: RosterProjectionSide) =>
    side?.readiness?.dataReady === true &&
    side.confirmation?.status === "CONFIRMED" &&
    side.rosterVersion != null &&
    JSON.stringify(side.rosterVersion) === JSON.stringify(side.confirmation.rosterVersion) &&
    (input.requiredStarterCount === undefined ||
      (Array.isArray(side.members) &&
        side.members.filter(
          (member) => member.isStarter === true && member.rosterStatus === "ACTIVE"
        ).length === input.requiredStarterCount));

  return (
    (!input.requiresExperimentalRules || env.LOCAL_MANUAL_EXPERIMENTAL_RULES === "true") &&
    canUseLocalManualRoster(env, input.homeMetadata) &&
    canUseLocalManualRoster(env, input.awayMetadata) &&
    input.officialCount > 0 &&
    input.head === input.projectionHead &&
    valid(input.projection?.home) &&
    valid(input.projection?.away)
  );
}

export function localRosterOnlyHead(
  base: number,
  head: number,
  events: Array<{ seq_no: number | string; event_type: string }>
): number {
  const safeTypes = new Set(["MATCH_ROSTER_BASELINE_IMPORTED", "ROSTER_READINESS_CONFIRMED"]);
  return head >= base &&
    events.length === head - base &&
    events.every((event, i) => Number(event.seq_no) === base + i + 1 && safeTypes.has(event.event_type))
    ? head
    : base;
}
