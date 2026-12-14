import { randomUUID } from "node:crypto";
import type { Pool, RowDataPacket } from "mysql2/promise";
import type { AuthenticatedUser } from "@basket-scoreboard/api-contracts";
import { insertAuditLog } from "../matchEventStore/auditRepository.js";

export function validateLocalTournamentCompletion(
  status: string,
  matches: string[]
): { ok: true } | { ok: false; message: string } {
  if (!["DRAFT", "ACTIVE", "COMPLETED"].includes(status)) {
    return { ok: false, message: "Only a local draft or active tournament can be completed." };
  }
  if (matches.length === 0) {
    return {
      ok: false,
      message: "Add and finish at least one match before completing the tournament."
    };
  }
  if (matches.some((matchStatus) => matchStatus !== "FINISHED" && matchStatus !== "FINAL")) {
    return {
      ok: false,
      message: "All tournament matches must be finished and synchronized first."
    };
  }
  return { ok: true };
}

type TournamentRow = RowDataPacket & { status: string; metadata: unknown };
type MatchStatusRow = RowDataPacket & {
  projection_status: string | null;
  last_event_seq: number | string | null;
  last_seq_no: number | string | null;
};

export async function completeLocalTournament(
  pool: Pool,
  tournamentId: string,
  user: AuthenticatedUser
): Promise<{ ok: true } | { ok: false; statusCode: number; message: string }> {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [tournaments] = await connection.query<TournamentRow[]>(
      "SELECT status, metadata FROM tournaments WHERE tournament_id = ? FOR UPDATE",
      [tournamentId]
    );
    if (!tournaments[0]) {
      await connection.rollback();
      return { ok: false, statusCode: 404, message: "Tournament not found." };
    }
    const rawMetadata = tournaments[0].metadata;
    const metadata = typeof rawMetadata === "string" ? JSON.parse(rawMetadata) : rawMetadata;
    if (
      tournaments[0].status === "DRAFT" &&
      (!metadata || typeof metadata !== "object" || !("localRulesDraft" in metadata))
    ) {
      await connection.rollback();
      return { ok: false, statusCode: 409, message: "Only local manual drafts can be completed." };
    }
    const [matches] = await connection.query<MatchStatusRow[]>(
      `SELECT JSON_UNQUOTE(JSON_EXTRACT(p.projection_data, '$.status')) AS projection_status,
              p.last_event_seq, s.last_seq_no
       FROM matches m
       LEFT JOIN match_projections p ON p.match_id = m.match_id AND p.projection_type = 'scoreboard'
       LEFT JOIN match_streams s ON s.match_id = m.match_id
       WHERE m.tournament_id = ? FOR UPDATE`,
      [tournamentId]
    );
    const check = validateLocalTournamentCompletion(
      tournaments[0].status,
      matches.map((match) =>
        match.last_event_seq !== null &&
        match.last_seq_no !== null &&
        Number(match.last_event_seq) === Number(match.last_seq_no)
          ? (match.projection_status ?? "UNKNOWN")
          : "STALE"
      )
    );
    if (!check.ok) {
      await connection.rollback();
      return { ok: false, statusCode: 409, message: check.message };
    }
    if (tournaments[0].status !== "COMPLETED") {
      await connection.query("UPDATE tournaments SET status = 'COMPLETED' WHERE tournament_id = ?", [
        tournamentId
      ]);
      await insertAuditLog(connection, {
        entityType: "tournament",
        entityId: tournamentId,
        action: "LOCAL_MANUAL_TOURNAMENT_COMPLETED",
        actorUserId: user.userId,
        actorRole: user.role,
        deviceId: user.deviceId,
        oldValue: { status: tournaments[0].status },
        newValue: { status: "COMPLETED" },
        reason: null,
        correlationId: randomUUID(),
        causationId: null,
        eventSeq: null
      });
    }
    await connection.commit();
    return { ok: true };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}
