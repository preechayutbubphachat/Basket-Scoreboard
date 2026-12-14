import { randomUUID } from "node:crypto";
import type { Pool, PoolConnection, RowDataPacket } from "mysql2/promise";
import {
  reasonCodes,
  type CancelMatchRequest,
  type CreateTeamRequest,
  type CreateTournamentMatchRequest,
  type CreateTournamentRequest,
  type PostponeMatchRequest,
  type ReasonCode,
  type TournamentScheduleMatch,
  type TournamentSetupTeam,
  type TournamentSummary,
  type UpdateMatchScheduleRequest
} from "@basket-scoreboard/api-contracts";
import type { AuthenticatedUser } from "../auth/sessionAuth.js";
import { insertAuditLog } from "../matchEventStore/auditRepository.js";
import { createMatch } from "../matchEventStore/createMatch.js";
import { parseJsonField } from "../matchEventStore/json.js";
import { getTournamentSchedule } from "./tournamentScheduleService.js";
import { findActiveCourtSnapshot } from "./venueCourtService.js";

type MatchSetupRow = RowDataPacket & {
  match_id: string;
  tournament_id: string | null;
  home_team_id: string | null;
  away_team_id: string | null;
  match_code: string | null;
  status: string;
  scheduled_at: Date | string | null;
  venue_name: string | null;
  metadata: unknown | null;
};

type EventCountRow = RowDataPacket & {
  event_count: number | string;
};

type TeamRow = RowDataPacket & {
  team_id: string;
  tournament_id: string | null;
  name: string;
  short_name: string | null;
  status: string;
};

type TournamentRow = RowDataPacket & {
  tournament_id: string;
  name: string;
  status: string;
};

type SetupResult<T> =
  | { ok: true; statusCode: number; value: T }
  | { ok: false; statusCode: number; reasonCode: ReasonCode; message: string };

export async function createTournamentSetup(
  pool: Pool,
  input: CreateTournamentRequest
): Promise<TournamentSummary> {
  const tournamentId = randomUUID();
  await pool.query(
    "INSERT INTO tournaments (tournament_id, name, status, starts_at, ends_at, metadata) VALUES (?, ?, ?, ?, ?, ?)",
    [
      tournamentId,
      input.name,
      input.status,
      input.startsAt ? new Date(input.startsAt) : null,
      input.endsAt ? new Date(input.endsAt) : null,
      JSON.stringify({})
    ]
  );

  return {
    tournamentId,
    name: input.name,
    status: input.status,
    matchCount: 0,
    liveMatchCount: 0,
    finishedMatchCount: 0
  };
}

export async function listTournamentSetupTeams(pool: Pool): Promise<TournamentSetupTeam[]> {
  const [rows] = await pool.query<TeamRow[]>(
    "SELECT team_id, tournament_id, name, short_name, status FROM teams ORDER BY name ASC, created_at ASC"
  );
  return rows.map(serializeTeam);
}

export async function createTournamentSetupTeam(
  pool: Pool,
  input: CreateTeamRequest
): Promise<TournamentSetupTeam> {
  const teamId = randomUUID();
  await pool.query(
    "INSERT INTO teams (team_id, tournament_id, name, short_name, status, metadata) VALUES (?, ?, ?, ?, 'ACTIVE', ?)",
    [
      teamId,
      input.tournamentId ?? null,
      input.name,
      input.shortName ?? null,
      JSON.stringify({})
    ]
  );

  return {
    teamId,
    tournamentId: input.tournamentId ?? null,
    name: input.name,
    shortName: input.shortName ?? null,
    status: "ACTIVE"
  };
}

export async function createScheduledTournamentMatch(
  pool: Pool,
  tournamentId: string,
  input: CreateTournamentMatchRequest,
  actor?: AuthenticatedUser
): Promise<SetupResult<{ matchId: string; currentSeq: number; scheduleMatch: TournamentScheduleMatch }>> {
  if (!(await findTournament(pool, tournamentId))) {
    return { ok: false, statusCode: 404, reasonCode: reasonCodes.MATCH_NOT_FOUND, message: "Tournament was not found" };
  }

  const teams = await findTeams(pool, [input.homeTeamId, input.awayTeamId]);
  const home = teams.get(input.homeTeamId);
  const away = teams.get(input.awayTeamId);
  if (!home || !away) {
    return { ok: false, statusCode: 404, reasonCode: reasonCodes.MATCH_NOT_FOUND, message: "Team was not found" };
  }

  const teamMismatch = [home, away].some((team) => team.tournament_id !== null && team.tournament_id !== tournamentId);
  if (teamMismatch) {
    return {
      ok: false,
      statusCode: 422,
      reasonCode: reasonCodes.VALIDATION_ERROR,
      message: "Team does not belong to the selected tournament"
    };
  }

  const court = input.courtId ? await findActiveCourtSnapshot(pool, input.courtId) : null;
  if (input.courtId && !court) {
    return { ok: false, statusCode: 404, reasonCode: reasonCodes.MATCH_NOT_FOUND, message: "Court was not found" };
  }

  const match = await createMatch({
    pool,
    input: {
      tournamentId,
      homeTeamId: input.homeTeamId,
      awayTeamId: input.awayTeamId,
      scheduledAt: input.scheduledAt ?? null,
      matchCode: input.roundLabel ?? null,
      venueName: court?.venueLabel ?? input.venueLabel ?? null,
      ruleProfileId: "FIBA_2024",
      metadata: {
        courtLabel: court?.courtLabel ?? input.courtLabel ?? null,
        courtId: court?.courtId ?? null,
        venueId: court?.venueId ?? null
      }
    }
  });

  if (actor) {
    await writePairingAudit(pool, {
      entityId: match.matchId,
      action: "MATCH_SCHEDULE_CREATED",
      actor,
      oldValue: null,
      newValue: {
        tournamentId,
        homeTeamId: input.homeTeamId,
        awayTeamId: input.awayTeamId,
        scheduledAt: input.scheduledAt ?? null,
        roundLabel: input.roundLabel ?? null,
        courtId: court?.courtId ?? null,
        courtLabel: court?.courtLabel ?? input.courtLabel ?? null,
        venueLabel: court?.venueLabel ?? input.venueLabel ?? null
      },
      reason: null
    });
  }

  const schedule = await getTournamentSchedule(pool, tournamentId);
  const scheduleMatch = schedule?.matches.find((item) => item.matchId === match.matchId);
  if (!scheduleMatch) {
    return {
      ok: false,
      statusCode: 500,
      reasonCode: reasonCodes.INTERNAL_ERROR,
      message: "Created match could not be loaded from schedule projection"
    };
  }

  return {
    ok: true,
    statusCode: 201,
    value: {
      matchId: match.matchId,
      currentSeq: match.currentSeq,
      scheduleMatch
    }
  };
}

export async function updateScheduledTournamentMatch(
  pool: Pool,
  matchId: string,
  input: UpdateMatchScheduleRequest,
  actor: AuthenticatedUser
): Promise<SetupResult<{ matchId: string; scheduleMatch: TournamentScheduleMatch }>> {
  const existing = await findMatchForPairing(pool, matchId);
  if (!existing) {
    return { ok: false, statusCode: 404, reasonCode: reasonCodes.MATCH_NOT_FOUND, message: "Match was not found" };
  }
  if (!existing.tournament_id) {
    return { ok: false, statusCode: 422, reasonCode: reasonCodes.VALIDATION_ERROR, message: "Match is not assigned to a tournament" };
  }
  if (existing.status === "FINAL" || existing.status === "CANCELLED") {
    return { ok: false, statusCode: 409, reasonCode: reasonCodes.VALIDATION_ERROR, message: "Cannot edit schedule for a finalized or cancelled match" };
  }

  const eventCount = await countMatchEvents(pool, matchId);
  const nextHomeTeamId = input.homeTeamId ?? existing.home_team_id;
  const nextAwayTeamId = input.awayTeamId ?? existing.away_team_id;
  const teamsChanged = (input.homeTeamId !== undefined && input.homeTeamId !== existing.home_team_id)
    || (input.awayTeamId !== undefined && input.awayTeamId !== existing.away_team_id);

  if (teamsChanged) {
    if (existing.status === "LIVE" || eventCount > 0) {
      return {
        ok: false,
        statusCode: 409,
        reasonCode: reasonCodes.VALIDATION_ERROR,
        message: "Cannot change teams after match has started or recorded events"
      };
    }
    if (!nextHomeTeamId || !nextAwayTeamId || nextHomeTeamId === nextAwayTeamId) {
      return {
        ok: false,
        statusCode: 422,
        reasonCode: reasonCodes.VALIDATION_ERROR,
        message: "Home and away teams must be valid and different"
      };
    }
    const teams = await findTeams(pool, [nextHomeTeamId, nextAwayTeamId]);
    const home = teams.get(nextHomeTeamId);
    const away = teams.get(nextAwayTeamId);
    if (!home || !away) {
      return { ok: false, statusCode: 404, reasonCode: reasonCodes.MATCH_NOT_FOUND, message: "Team was not found" };
    }
    const teamMismatch = [home, away].some((team) => team.tournament_id !== null && team.tournament_id !== existing.tournament_id);
    if (teamMismatch) {
      return {
        ok: false,
        statusCode: 422,
        reasonCode: reasonCodes.VALIDATION_ERROR,
        message: "Team does not belong to the match tournament"
      };
    }
  }

  const court = input.courtId ? await findActiveCourtSnapshot(pool, input.courtId) : null;
  if (input.courtId && !court) {
    return { ok: false, statusCode: 404, reasonCode: reasonCodes.MATCH_NOT_FOUND, message: "Court was not found" };
  }

  const currentMetadata = parseJsonField<Record<string, unknown>>(existing.metadata) ?? {};
  const nextMetadata: Record<string, unknown> = {
    ...currentMetadata,
    ...(input.courtId !== undefined
      ? {
          courtId: court?.courtId ?? null,
          venueId: court?.venueId ?? null,
          courtLabel: court?.courtLabel ?? (input.courtLabel ?? null)
        }
      : input.courtLabel !== undefined
        ? { courtLabel: input.courtLabel }
        : {})
  };
  if (input.scheduledAt !== undefined && input.scheduledAt !== null) {
    nextMetadata.postponed = false;
  }

  const nextVenueName = input.courtId !== undefined
    ? (court?.venueLabel ?? input.venueLabel ?? null)
    : input.venueLabel !== undefined
      ? input.venueLabel
      : existing.venue_name;
  const nextMatchCode = input.roundLabel !== undefined ? input.roundLabel : existing.match_code;
  const nextScheduledAt = input.scheduledAt !== undefined
    ? (input.scheduledAt ? new Date(input.scheduledAt) : null)
    : existing.scheduled_at;
  const nextStatus = existing.status === "DRAFT" && nextMetadata.postponed === false && nextScheduledAt
    ? "SCHEDULED"
    : existing.status;

  await pool.query(
    "UPDATE matches SET home_team_id = ?, away_team_id = ?, match_code = ?, status = ?, scheduled_at = ?, venue_name = ?, metadata = ? WHERE match_id = ?",
    [
      nextHomeTeamId,
      nextAwayTeamId,
      nextMatchCode,
      nextStatus,
      nextScheduledAt,
      nextVenueName,
      JSON.stringify(nextMetadata),
      matchId
    ]
  );

  await writePairingAudit(pool, {
    entityId: matchId,
    action: "MATCH_SCHEDULE_UPDATED",
    actor,
    oldValue: {
      homeTeamId: existing.home_team_id,
      awayTeamId: existing.away_team_id,
      scheduledAt: existing.scheduled_at,
      matchCode: existing.match_code,
      venueName: existing.venue_name,
      status: existing.status
    },
    newValue: {
      homeTeamId: nextHomeTeamId,
      awayTeamId: nextAwayTeamId,
      scheduledAt: nextScheduledAt,
      matchCode: nextMatchCode,
      venueName: nextVenueName,
      status: nextStatus
    },
    reason: input.reason ?? null
  });

  const schedule = await getTournamentSchedule(pool, existing.tournament_id);
  const scheduleMatch = schedule?.matches.find((item) => item.matchId === matchId);
  if (!scheduleMatch) {
    return { ok: false, statusCode: 500, reasonCode: reasonCodes.INTERNAL_ERROR, message: "Updated match could not be loaded from schedule projection" };
  }

  return { ok: true, statusCode: 200, value: { matchId, scheduleMatch } };
}

export async function postponeScheduledTournamentMatch(
  pool: Pool,
  matchId: string,
  input: PostponeMatchRequest,
  actor: AuthenticatedUser
): Promise<SetupResult<{ matchId: string; scheduleMatch: TournamentScheduleMatch }>> {
  const existing = await findMatchForPairing(pool, matchId);
  if (!existing) {
    return { ok: false, statusCode: 404, reasonCode: reasonCodes.MATCH_NOT_FOUND, message: "Match was not found" };
  }
  if (!existing.tournament_id) {
    return { ok: false, statusCode: 422, reasonCode: reasonCodes.VALIDATION_ERROR, message: "Match is not assigned to a tournament" };
  }
  if (existing.status === "FINAL" || existing.status === "CANCELLED" || existing.status === "LIVE") {
    return { ok: false, statusCode: 409, reasonCode: reasonCodes.VALIDATION_ERROR, message: "Cannot postpone a live, finalized, or cancelled match" };
  }
  const eventCount = await countMatchEvents(pool, matchId);
  if (eventCount > 0) {
    return { ok: false, statusCode: 409, reasonCode: reasonCodes.VALIDATION_ERROR, message: "Cannot postpone a match that already has recorded events" };
  }

  const currentMetadata = parseJsonField<Record<string, unknown>>(existing.metadata) ?? {};
  const nextScheduledAt = input.scheduledAt !== undefined
    ? (input.scheduledAt ? new Date(input.scheduledAt) : null)
    : existing.scheduled_at;
  const nextStatus = input.scheduledAt ? "SCHEDULED" : "DRAFT";
  const nextMetadata = {
    ...currentMetadata,
    postponed: !input.scheduledAt,
    postponeReason: input.reason,
    postponedAt: new Date().toISOString()
  };

  await pool.query(
    "UPDATE matches SET status = ?, scheduled_at = ?, metadata = ? WHERE match_id = ?",
    [nextStatus, nextScheduledAt, JSON.stringify(nextMetadata), matchId]
  );

  await writePairingAudit(pool, {
    entityId: matchId,
    action: "MATCH_POSTPONED",
    actor,
    oldValue: { status: existing.status, scheduledAt: existing.scheduled_at },
    newValue: { status: nextStatus, scheduledAt: nextScheduledAt, postponed: !input.scheduledAt },
    reason: input.reason
  });

  const schedule = await getTournamentSchedule(pool, existing.tournament_id);
  const scheduleMatch = schedule?.matches.find((item) => item.matchId === matchId);
  if (!scheduleMatch) {
    return { ok: false, statusCode: 500, reasonCode: reasonCodes.INTERNAL_ERROR, message: "Postponed match could not be loaded from schedule projection" };
  }

  return { ok: true, statusCode: 200, value: { matchId, scheduleMatch } };
}

export async function cancelScheduledTournamentMatch(
  pool: Pool,
  matchId: string,
  input: CancelMatchRequest,
  actor: AuthenticatedUser
): Promise<SetupResult<{ matchId: string; scheduleMatch: TournamentScheduleMatch }>> {
  const existing = await findMatchForPairing(pool, matchId);
  if (!existing) {
    return { ok: false, statusCode: 404, reasonCode: reasonCodes.MATCH_NOT_FOUND, message: "Match was not found" };
  }
  if (!existing.tournament_id) {
    return { ok: false, statusCode: 422, reasonCode: reasonCodes.VALIDATION_ERROR, message: "Match is not assigned to a tournament" };
  }
  if (existing.status === "FINAL" || existing.status === "LIVE" || existing.status === "CANCELLED") {
    return { ok: false, statusCode: 409, reasonCode: reasonCodes.VALIDATION_ERROR, message: "Cannot cancel a live, finalized, or already cancelled match" };
  }
  const eventCount = await countMatchEvents(pool, matchId);
  if (eventCount > 0) {
    return { ok: false, statusCode: 409, reasonCode: reasonCodes.VALIDATION_ERROR, message: "Cannot cancel a match that already has recorded events" };
  }

  const currentMetadata = parseJsonField<Record<string, unknown>>(existing.metadata) ?? {};
  const nextMetadata = {
    ...currentMetadata,
    postponed: false,
    cancelReason: input.reason,
    cancelledAt: new Date().toISOString()
  };

  await pool.query(
    "UPDATE matches SET status = 'CANCELLED', metadata = ? WHERE match_id = ?",
    [JSON.stringify(nextMetadata), matchId]
  );

  await writePairingAudit(pool, {
    entityId: matchId,
    action: "MATCH_CANCELLED",
    actor,
    oldValue: { status: existing.status, scheduledAt: existing.scheduled_at },
    newValue: { status: "CANCELLED" },
    reason: input.reason
  });

  const schedule = await getTournamentSchedule(pool, existing.tournament_id);
  const scheduleMatch = schedule?.matches.find((item) => item.matchId === matchId);
  if (!scheduleMatch) {
    return { ok: false, statusCode: 500, reasonCode: reasonCodes.INTERNAL_ERROR, message: "Cancelled match could not be loaded from schedule projection" };
  }

  return { ok: true, statusCode: 200, value: { matchId, scheduleMatch } };
}

async function findMatchForPairing(pool: Pool, matchId: string) {
  const [rows] = await pool.query<MatchSetupRow[]>(
    "SELECT match_id, tournament_id, home_team_id, away_team_id, match_code, status, scheduled_at, venue_name, metadata FROM matches WHERE match_id = ? LIMIT 1",
    [matchId]
  );
  return rows[0] ?? null;
}

async function countMatchEvents(pool: Pool, matchId: string) {
  const [rows] = await pool.query<EventCountRow[]>(
    "SELECT COUNT(*) AS event_count FROM match_events WHERE match_id = ?",
    [matchId]
  );
  return Number(rows[0]?.event_count ?? 0);
}

async function writePairingAudit(
  pool: Pool,
  input: {
    entityId: string;
    action: string;
    actor: AuthenticatedUser;
    oldValue: unknown | null;
    newValue: unknown | null;
    reason: string | null;
  }
) {
  const poolWithConnection = pool as Pool & { getConnection?: Pool["getConnection"] };
  const connection = typeof poolWithConnection.getConnection === "function"
    ? await poolWithConnection.getConnection()
    : pool as unknown as PoolConnection;
  try {
    await insertAuditLog(connection, {
      entityType: "match",
      entityId: input.entityId,
      action: input.action,
      actorUserId: input.actor.userId,
      actorRole: input.actor.role,
      deviceId: input.actor.deviceId ?? "admin-web",
      oldValue: input.oldValue,
      newValue: input.newValue,
      reason: input.reason,
      correlationId: randomUUID(),
      causationId: null,
      eventSeq: null
    });
  } finally {
    if (typeof poolWithConnection.getConnection === "function") {
      connection.release();
    }
  }
}

async function findTournament(pool: Pool, tournamentId: string) {
  const [rows] = await pool.query<TournamentRow[]>(
    "SELECT tournament_id, name, status FROM tournaments WHERE tournament_id = ? LIMIT 1",
    [tournamentId]
  );
  return rows[0] ?? null;
}

async function findTeams(pool: Pool, teamIds: [string, string]) {
  const [rows] = await pool.query<TeamRow[]>(
    "SELECT team_id, tournament_id, name, status FROM teams WHERE team_id IN (?, ?) AND status = 'ACTIVE'",
    teamIds
  );
  return new Map(rows.map((row) => [row.team_id, row]));
}

function serializeTeam(row: TeamRow): TournamentSetupTeam {
  return {
    teamId: row.team_id,
    tournamentId: row.tournament_id,
    name: row.name,
    shortName: row.short_name,
    status: row.status
  };
}
