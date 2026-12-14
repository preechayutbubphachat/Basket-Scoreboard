import { randomUUID } from "node:crypto";
import type { Pool, PoolConnection, RowDataPacket } from "mysql2/promise";
import type { AuthenticatedUser } from "@basket-scoreboard/api-contracts";
import { insertAuditLog } from "../matchEventStore/auditRepository.js";
import { getTournamentStandings } from "./tournamentStandingsService.js";
import {
  localPublicationFingerprint,
  validateLocalPublication,
  type LocalPublicationMatchSnapshot
} from "./localPublicationPolicy.js";

function toRecord(value: unknown): Record<string, unknown> {
  const parsed = typeof value === "string" ? JSON.parse(value) : value;
  return parsed && typeof parsed === "object" && !Array.isArray(parsed)
    ? (parsed as Record<string, unknown>)
    : {};
}

function toScore(value: unknown): number | null {
  return typeof value === "number" ? value : null;
}

type TournamentRow = RowDataPacket & {
  status: string;
  name: string;
  metadata: unknown;
};

type MatchSourceRow = RowDataPacket & {
  match_id: string;
  rule_profile_id: string | null;
  home_team_id: string | null;
  away_team_id: string | null;
  home_name: string | null;
  away_name: string | null;
  projection_data: unknown;
  last_event_seq: number | string | null;
  last_seq_no: number | string | null;
};

async function readSource(connection: PoolConnection, tournamentId: string) {
  const [tournaments] = await connection.query<TournamentRow[]>(
    "SELECT status, name, metadata FROM tournaments WHERE tournament_id = ? FOR UPDATE",
    [tournamentId]
  );
  if (!tournaments[0]) return null;
  const metadata = toRecord(tournaments[0].metadata);
  if (!metadata.localRulesDraft) return null;

  const [rows] = await connection.query<MatchSourceRow[]>(
    `SELECT m.match_id, m.rule_profile_id, m.home_team_id, m.away_team_id, h.name AS home_name, a.name AS away_name,
       p.projection_data, p.last_event_seq, s.last_seq_no
     FROM matches m
     LEFT JOIN teams h ON h.team_id = m.home_team_id
     LEFT JOIN teams a ON a.team_id = m.away_team_id
     LEFT JOIN match_projections p ON p.match_id = m.match_id AND p.projection_type = 'scoreboard'
     LEFT JOIN match_streams s ON s.match_id = m.match_id
     WHERE m.tournament_id = ?
     ORDER BY m.match_id
     FOR UPDATE`,
    [tournamentId]
  );

  const matches: LocalPublicationMatchSnapshot[] = rows.map((row) => {
    const projection = toRecord(row.projection_data);
    return {
      matchId: row.match_id,
      ruleProfileId: row.rule_profile_id,
      homeTeamId: row.home_team_id,
      awayTeamId: row.away_team_id,
      homeName: row.home_name,
      awayName: row.away_name,
      status: typeof projection.status === "string" ? projection.status : null,
      homeScore: toScore(projection.homeScore),
      awayScore: toScore(projection.awayScore),
      projectionSeq: row.last_event_seq === null ? null : Number(row.last_event_seq),
      streamSeq: row.last_seq_no === null ? null : Number(row.last_seq_no)
    };
  });

  return { status: tournaments[0].status, name: tournaments[0].name, metadata, matches };
}

export async function publishLocalResult(
  pool: Pool,
  tournamentId: string,
  user: AuthenticatedUser
): Promise<{ ok: true; publishedAt: string } | { ok: false; message: string }> {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const source = await readSource(connection, tournamentId);
    if (!source) {
      await connection.rollback();
      return { ok: false, message: "Local tournament not found." };
    }
    const problem = validateLocalPublication(source.status, source.matches);
    if (problem) {
      await connection.rollback();
      return { ok: false, message: problem };
    }
    const standings = await getTournamentStandings(connection as unknown as Pool, tournamentId);
    if (!standings || standings.summary.excludedMatchCount !== 0) {
      await connection.rollback();
      return { ok: false, message: "The standings contain excluded matches." };
    }
    const publication = {
      fingerprint: localPublicationFingerprint(
        { name: source.name, rules: source.metadata.localRulesDraft },
        source.matches
      ),
      publishedAt: new Date().toISOString(),
      standings
    };
    await connection.query("UPDATE tournaments SET metadata = ? WHERE tournament_id = ?", [
      JSON.stringify({ ...source.metadata, localPublishedResult: publication }),
      tournamentId
    ]);
    await insertAuditLog(connection, {
      entityType: "tournament",
      entityId: tournamentId,
      action: "LOCAL_RESULT_PUBLISHED",
      actorUserId: user.userId,
      actorRole: user.role,
      deviceId: user.deviceId,
      oldValue: source.metadata.localPublishedResult ?? null,
      newValue: { fingerprint: publication.fingerprint, publishedAt: publication.publishedAt },
      reason: null,
      correlationId: randomUUID(),
      causationId: null,
      eventSeq: null
    });
    await connection.commit();
    return { ok: true, publishedAt: publication.publishedAt };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export async function getPublishedLocalResult(pool: Pool, tournamentId: string) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const source = await readSource(connection, tournamentId);
    const stored = source?.metadata.localPublishedResult as
      | { fingerprint?: string; publishedAt?: string; standings?: unknown }
      | undefined;
    if (
      !source ||
      !stored ||
      typeof stored.fingerprint !== "string" ||
      typeof stored.publishedAt !== "string" ||
      !stored.standings ||
      validateLocalPublication(source.status, source.matches) ||
      localPublicationFingerprint(
        { name: source.name, rules: source.metadata.localRulesDraft },
        source.matches
      ) !== stored.fingerprint
    ) {
      await connection.rollback();
      return null;
    }
    await connection.commit();
    return { publishedAt: stored.publishedAt, standings: stored.standings };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}
