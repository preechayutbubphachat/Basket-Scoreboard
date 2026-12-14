import type { Pool, PoolConnection, RowDataPacket } from "mysql2/promise";
import type {
  MatchEventType,
  MatchSummaryOutcome,
  MatchSummaryPeriodBreakdown,
  MatchSummaryPlayer,
  MatchSummaryResponse,
  MatchSummaryTeam,
  PublicMatchSummaryResponse,
  RosterStatus
} from "@basket-scoreboard/api-contracts";
import { getScoreboardProjectionView, listMatchEvents, type MatchEventRecord } from "./repositories.js";
import { recoverRosterBaselineForMatch } from "../rosters/rosterBaselineRepository.js";

type RosterSummaryRow = RowDataPacket & {
  roster_player_id: string;
  match_id: string;
  team_side: "HOME" | "AWAY";
  team_id: string;
  player_id: string;
  display_name_snapshot: string;
  jersey_number_snapshot: string | null;
  roster_status: RosterStatus;
  is_starter: number | boolean;
  is_captain: number | boolean;
};

type SideKey = "home" | "away";

export async function getMatchSummary(options: { pool: Pool; matchId: string }): Promise<MatchSummaryResponse | null> {
  const connection = await options.pool.getConnection();

  try {
    return getMatchSummaryWithConnection(connection, options.matchId);
  } finally {
    connection.release();
  }
}

export async function getPublicMatchSummary(options: {
  pool: Pool;
  matchId: string;
}): Promise<PublicMatchSummaryResponse | null> {
  const summary = await getMatchSummary(options);
  if (!summary) {
    return null;
  }
  if (summary.status !== "FINAL" && summary.status !== "FINISHED") {
    return null;
  }
  const outcome = deriveFinalOutcome(summary.home.score, summary.away.score);
  return {
    matchId: summary.matchId,
    status: summary.status,
    outcome,
    periodNumber: summary.periodNumber,
    periodType: summary.periodType,
    home: {
      teamName: summary.home.teamName,
      score: summary.home.score
    },
    away: {
      teamName: summary.away.teamName,
      score: summary.away.score
    },
    periodBreakdown: summary.periodBreakdown ?? [],
    generatedAt: summary.generatedAt
  };
}

export async function getMatchSummaryWithConnection(
  connection: PoolConnection,
  matchId: string
): Promise<MatchSummaryResponse | null> {
  const projection = await getScoreboardProjectionView(connection, matchId);
  if (!projection) {
    return null;
  }

  const roster = await listSummaryRoster(connection, matchId);
  const events = await listMatchEvents(connection, matchId);
  const players = createPlayerMap(roster);
  const unattributedPoints = { home: 0, away: 0 };

  for (const event of events) {
    applyEventToSummaryPlayers(event, players, unattributedPoints);
  }

  const outcome = deriveSummaryOutcome(projection.status, projection.homeScore, projection.awayScore);
  const periodBreakdown = derivePeriodBreakdown(events, projection.periodNumber);

  return {
    matchId,
    status: projection.status,
    outcome,
    periodNumber: projection.periodNumber,
    periodType: projection.periodType ?? "REGULATION",
    currentSeq: projection.currentSeq,
    home: buildTeamSummary({
      teamId: projection.homeTeamId ?? null,
      teamName: projection.homeTeamName ?? "HOME",
      score: projection.homeScore,
      teamFouls: projection.teamFouls.home,
      timeoutsUsed: projection.timeouts?.home.used ?? 0,
      timeoutsRemaining: projection.timeouts?.home.remaining ?? 5,
      unattributedPoints: unattributedPoints.home,
      players: Array.from(players.values()).filter((player) => player.teamSide === "HOME")
    }),
    away: buildTeamSummary({
      teamId: projection.awayTeamId ?? null,
      teamName: projection.awayTeamName ?? "AWAY",
      score: projection.awayScore,
      teamFouls: projection.teamFouls.away,
      timeoutsUsed: projection.timeouts?.away.used ?? 0,
      timeoutsRemaining: projection.timeouts?.away.remaining ?? 5,
      unattributedPoints: unattributedPoints.away,
      players: Array.from(players.values()).filter((player) => player.teamSide === "AWAY")
    }),
    periodBreakdown,
    events: countEvents(events),
    generatedAt: new Date().toISOString()
  };
}

async function listSummaryRoster(connection: PoolConnection, matchId: string): Promise<RosterSummaryRow[]> {
  const [rows] = await connection.query<RosterSummaryRow[]>(
    "SELECT roster_player_id, match_id, team_side, team_id, player_id, display_name_snapshot, jersey_number_snapshot, roster_status, is_starter, is_captain FROM match_roster_players WHERE match_id = ? ORDER BY team_side, jersey_number_snapshot IS NULL, jersey_number_snapshot, display_name_snapshot",
    [matchId]
  );
  const recovered = await Promise.all(([
    "HOME",
    "AWAY"
  ] as const).map(async (teamSide) => ({ teamSide, recovery: await recoverRosterBaselineForMatch(connection, matchId, teamSide) })));
  const authoritativeBySide = new Map(
    recovered
      .filter((entry): entry is { teamSide: "HOME" | "AWAY"; recovery: NonNullable<typeof entry.recovery> } => entry.recovery !== null)
      .map(({ teamSide, recovery }) => [teamSide, recovery.projection] as const)
  );
  if (authoritativeBySide.size === 0) return rows;

  return ([("HOME" as const), ("AWAY" as const)]).flatMap((teamSide) => {
    const projection = authoritativeBySide.get(teamSide);
    if (!projection) return rows.filter((row) => row.team_side === teamSide);
    return projection.members.map((member) => ({
      roster_player_id: `baseline:${teamSide}:${member.playerId}`,
      match_id: matchId,
      team_side: teamSide,
      team_id: member.teamId,
      player_id: member.playerId,
      display_name_snapshot: member.displayName,
      jersey_number_snapshot: member.jerseyNumber,
      roster_status: member.rosterStatus,
      is_starter: member.isStarter,
      is_captain: member.isCaptain
    })) as unknown as RosterSummaryRow[];
  });
}

function createPlayerMap(roster: RosterSummaryRow[]) {
  const players = new Map<string, MatchSummaryPlayer>();
  for (const row of roster) {
    players.set(row.player_id, {
      playerId: row.player_id,
      jerseyNumber: row.jersey_number_snapshot,
      displayName: row.display_name_snapshot,
      teamSide: row.team_side,
      isStarter: row.is_starter === true || row.is_starter === 1,
      isCaptain: row.is_captain === true || row.is_captain === 1,
      status: row.roster_status,
      points: 0,
      personalFouls: 0
    });
  }
  return players;
}

function applyEventToSummaryPlayers(
  event: MatchEventRecord,
  players: Map<string, MatchSummaryPlayer>,
  unattributedPoints: Record<SideKey, number>
) {
  const payload = event.payload;
  if (!payload || typeof payload !== "object") {
    return;
  }
  const data = payload as Record<string, unknown>;
  const teamSide = data.teamSide === "HOME" || data.teamSide === "AWAY" ? data.teamSide : null;
  const sideKey: SideKey | null = teamSide === "HOME" ? "home" : teamSide === "AWAY" ? "away" : null;

  if (event.eventType === "SCORE_ADDED") {
    const points = numberOrDefault(data.points, 0);
    const playerId = typeof data.playerId === "string" ? data.playerId : null;
    if (!playerId) {
      if (sideKey) unattributedPoints[sideKey] += points;
      return;
    }
    const player = getOrCreateEventPlayer(players, playerId, teamSide, data);
    player.points += points;
    return;
  }

  if (event.eventType === "PLAYER_FOUL_ADDED") {
    const playerId = typeof data.playerId === "string" ? data.playerId : null;
    if (!playerId) return;
    const player = getOrCreateEventPlayer(players, playerId, teamSide, data);
    player.personalFouls += 1;
  }
}

function getOrCreateEventPlayer(
  players: Map<string, MatchSummaryPlayer>,
  playerId: string,
  teamSide: "HOME" | "AWAY" | null,
  data: Record<string, unknown>
) {
  const existing = players.get(playerId);
  if (existing) return existing;

  const player: MatchSummaryPlayer = {
    playerId,
    jerseyNumber: stringOrNull(data.jerseyNumberSnapshot) ?? stringOrNull(data.jerseyNumber),
    displayName: stringOrNull(data.playerNameSnapshot) ?? stringOrNull(data.playerName) ?? "Unknown player",
    teamSide: teamSide ?? "HOME",
    isStarter: false,
    isCaptain: false,
    status: "ACTIVE",
    points: 0,
    personalFouls: 0
  };
  players.set(playerId, player);
  return player;
}

function buildTeamSummary(input: MatchSummaryTeam): MatchSummaryTeam {
  return {
    ...input,
    players: [...input.players].sort((left, right) => {
      const leftJersey = left.jerseyNumber ?? "";
      const rightJersey = right.jerseyNumber ?? "";
      return leftJersey.localeCompare(rightJersey, undefined, { numeric: true }) ||
        left.displayName.localeCompare(right.displayName);
    })
  };
}

function countEvents(events: MatchEventRecord[]): MatchSummaryResponse["events"] {
  return {
    total: events.length,
    scoreEvents: countBy(events, ["SCORE_ADDED"]),
    foulEvents: countBy(events, ["TEAM_FOUL_ADDED", "PLAYER_FOUL_ADDED"]),
    timeoutEvents: countBy(events, ["TIMEOUT_GRANTED", "TIMEOUT_ENDED"]),
    lifecycleEvents: countBy(events, ["MATCH_STARTED", "PERIOD_STARTED", "PERIOD_ENDED", "OVERTIME_STARTED", "MATCH_FINISHED"]),
    correctionEvents: countBy(events, [
      "CORRECTION_REQUESTED",
      "SCORE_REMOVED_BY_CORRECTION",
      "CORRECTION_APPLIED",
      "CORRECTION_REJECTED",
      "SCORE_CORRECTED",
      "TEAM_FOUL_CORRECTED",
      "PLAYER_FOUL_CORRECTED",
      "TIMEOUT_CORRECTED",
      "GAME_CLOCK_CORRECTED",
      "SHOT_CLOCK_CORRECTED"
    ])
  };
}

function countBy(events: MatchEventRecord[], eventTypes: MatchEventType[]) {
  const accepted = new Set<string>(eventTypes);
  return events.filter((event) => accepted.has(event.eventType)).length;
}

function numberOrDefault(value: unknown, fallback: number) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function stringOrNull(value: unknown) {
  return typeof value === "string" ? value : null;
}

function deriveFinalOutcome(homeScore: number, awayScore: number): "HOME_WIN" | "AWAY_WIN" | "TIE" {
  if (homeScore > awayScore) return "HOME_WIN";
  if (awayScore > homeScore) return "AWAY_WIN";
  return "TIE";
}

function deriveSummaryOutcome(status: string, homeScore: number, awayScore: number): MatchSummaryOutcome {
  if (status === "FINAL" || status === "FINISHED") {
    return deriveFinalOutcome(homeScore, awayScore);
  }
  return "IN_PROGRESS";
}

function formatPeriodLabel(periodNumber: number, periodType: "REGULATION" | "OVERTIME") {
  if (periodType === "OVERTIME" || periodNumber > 4) {
    return `OT${Math.max(1, periodNumber - 4)}`;
  }
  return `Q${periodNumber}`;
}

function derivePeriodBreakdown(
  events: MatchEventRecord[],
  projectedPeriodNumber: number
): MatchSummaryPeriodBreakdown[] {
  const buckets = new Map<number, MatchSummaryPeriodBreakdown>();
  const eventPeriodById = new Map<string, number>();

  const ensurePeriod = (periodNumber: number, periodType?: "REGULATION" | "OVERTIME") => {
    const safePeriod = Math.max(1, periodNumber);
    const resolvedType: "REGULATION" | "OVERTIME" = periodType ?? (safePeriod > 4 ? "OVERTIME" : "REGULATION");
    const existing = buckets.get(safePeriod);
    if (existing) return existing;
    const created: MatchSummaryPeriodBreakdown = {
      periodNumber: safePeriod,
      periodType: resolvedType,
      label: formatPeriodLabel(safePeriod, resolvedType),
      homePoints: 0,
      awayPoints: 0,
      homeFouls: 0,
      awayFouls: 0
    };
    buckets.set(safePeriod, created);
    return created;
  };

  let activePeriod = 1;
  for (let p = 1; p <= Math.max(1, projectedPeriodNumber); p += 1) {
    ensurePeriod(p);
  }

  for (const event of events) {
    const data = (event.payload && typeof event.payload === "object")
      ? (event.payload as Record<string, unknown>)
      : {};

    if (event.eventType === "PERIOD_STARTED" || event.eventType === "OVERTIME_STARTED") {
      const nextPeriod = numberOrDefault(data.periodNumber, activePeriod);
      const nextType = event.eventType === "OVERTIME_STARTED" || nextPeriod > 4 ? "OVERTIME" : "REGULATION";
      activePeriod = Math.max(1, nextPeriod);
      ensurePeriod(activePeriod, nextType);
      eventPeriodById.set(event.eventId, activePeriod);
      continue;
    }

    const explicitPeriod = typeof data.periodNumber === "number" && Number.isFinite(data.periodNumber)
      ? Math.max(1, data.periodNumber)
      : activePeriod;
    eventPeriodById.set(event.eventId, explicitPeriod);
    const targetEventId = typeof data.targetEventId === "string" ? data.targetEventId : null;
    const targetPeriod = targetEventId && eventPeriodById.has(targetEventId)
      ? eventPeriodById.get(targetEventId)!
      : explicitPeriod;
    const bucket = ensurePeriod(targetPeriod);
    const teamSide = data.teamSide === "HOME" || data.teamSide === "AWAY" ? data.teamSide : null;

    if (event.eventType === "SCORE_ADDED" && teamSide) {
      const pts = numberOrDefault(data.points, 0);
      if (teamSide === "HOME") bucket.homePoints += pts;
      else bucket.awayPoints += pts;
    } else if ((event.eventType === "SCORE_CORRECTED" || event.eventType === "SCORE_REMOVED_BY_CORRECTION") && teamSide) {
      const delta = typeof data.pointsDelta === "number"
        ? data.pointsDelta
        : -Math.abs(numberOrDefault(data.points, numberOrDefault(data.removedPoints, 0)));
      if (teamSide === "HOME") bucket.homePoints = Math.max(0, bucket.homePoints + delta);
      else bucket.awayPoints = Math.max(0, bucket.awayPoints + delta);
    } else if ((event.eventType === "PLAYER_FOUL_ADDED" || event.eventType === "TEAM_FOUL_ADDED") && teamSide) {
      if (teamSide === "HOME") bucket.homeFouls += 1;
      else bucket.awayFouls += 1;
    } else if ((event.eventType === "PLAYER_FOUL_CORRECTED" || event.eventType === "TEAM_FOUL_CORRECTED") && teamSide) {
      if (teamSide === "HOME") bucket.homeFouls = Math.max(0, bucket.homeFouls - 1);
      else bucket.awayFouls = Math.max(0, bucket.awayFouls - 1);
    }
  }

  return Array.from(buckets.values()).sort((a, b) => a.periodNumber - b.periodNumber);
}
