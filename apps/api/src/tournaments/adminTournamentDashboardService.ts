import { randomUUID } from "node:crypto";
import type { Pool, RowDataPacket } from "mysql2/promise";
import type {
  AdminTournamentAuditItem,
  AdminTournamentOverviewResponse,
  AuthenticatedUser,
  UpdateTournamentStatusInput
} from "@basket-scoreboard/api-contracts";
import { insertAuditLog } from "../matchEventStore/auditRepository.js";
import { listTournamentSummaries } from "./tournamentScheduleService.js";

type CountRow = RowDataPacket & { n: number };
type AuditRow = RowDataPacket & {
  audit_id: string;
  entity_type: string;
  entity_id: string;
  action: string;
  actor_role: string | null;
  reason: string | null;
  created_at: Date | string;
};
type TournamentRow = RowDataPacket & {
  tournament_id: string;
  name: string;
  status: string;
};

export async function getAdminTournamentDashboardOverview(
  pool: Pool
): Promise<AdminTournamentOverviewResponse> {
  const tournaments = await listTournamentSummaries(pool);

  const [[teamRows], [venueRows], [courtRows], [auditRows]] = await Promise.all([
    pool.query<CountRow[]>("SELECT COUNT(*) AS n FROM teams"),
    pool.query<CountRow[]>("SELECT COUNT(*) AS n FROM venues"),
    pool.query<CountRow[]>("SELECT COUNT(*) AS n FROM courts"),
    pool.query<AuditRow[]>(
      `SELECT audit_id, entity_type, entity_id, action, actor_role, reason, created_at
       FROM audit_logs
       WHERE entity_type IN ('tournament', 'match', 'court')
       ORDER BY created_at DESC
       LIMIT 15`
    )
  ]);

  let activeTournaments = 0;
  let draftTournaments = 0;
  let completedTournaments = 0;
  let totalMatches = 0;
  let liveMatches = 0;
  let finishedMatches = 0;

  for (const t of tournaments) {
    const st = t.status.toUpperCase();
    if (st === "ACTIVE") activeTournaments += 1;
    else if (st === "DRAFT") draftTournaments += 1;
    else if (st === "COMPLETED" || st === "FINISHED") completedTournaments += 1;

    totalMatches += Number(t.matchCount ?? 0);
    liveMatches += Number(t.liveMatchCount ?? 0);
    finishedMatches += Number(t.finishedMatchCount ?? 0);
  }

  const scheduledMatches = Math.max(0, totalMatches - liveMatches - finishedMatches);

  const recentAuditActivity: AdminTournamentAuditItem[] = auditRows.map((row) => ({
    auditId: String(row.audit_id),
    entityType: String(row.entity_type),
    entityId: String(row.entity_id),
    action: String(row.action),
    actorRole: row.actor_role ?? null,
    reason: row.reason ?? null,
    createdAt:
      row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at)
  }));

  return {
    metrics: {
      totalTournaments: tournaments.length,
      activeTournaments,
      draftTournaments,
      completedTournaments,
      totalMatches,
      liveMatches,
      scheduledMatches,
      finishedMatches,
      totalTeams: Number(teamRows[0]?.n ?? 0),
      totalVenues: Number(venueRows[0]?.n ?? 0),
      totalCourts: Number(courtRows[0]?.n ?? 0)
    },
    tournaments: tournaments.map((t) => ({
      tournamentId: t.tournamentId,
      name: t.name,
      status: t.status,
      matchCount: Number(t.matchCount ?? 0),
      liveMatchCount: Number(t.liveMatchCount ?? 0),
      finishedMatchCount: Number(t.finishedMatchCount ?? 0)
    })),
    recentAuditActivity,
    generatedAt: new Date().toISOString()
  };
}

export async function updateTournamentStatusGuarded(
  pool: Pool,
  tournamentId: string,
  input: UpdateTournamentStatusInput,
  user: AuthenticatedUser
): Promise<
  | { ok: true; tournament: { tournamentId: string; name: string; previousStatus: string; status: string } }
  | { ok: false; statusCode: number; message: string }
> {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [rows] = await connection.query<TournamentRow[]>(
      "SELECT tournament_id, name, status FROM tournaments WHERE tournament_id = ? FOR UPDATE",
      [tournamentId]
    );
    const existing = rows[0];
    if (!existing) {
      await connection.rollback();
      return { ok: false, statusCode: 404, message: "Tournament not found" };
    }

    const previousStatus = existing.status;
    if (previousStatus !== input.status) {
      await connection.query(
        "UPDATE tournaments SET status = ? WHERE tournament_id = ?",
        [input.status, tournamentId]
      );
    }

    await insertAuditLog(connection, {
      entityType: "tournament",
      entityId: tournamentId,
      action: "TOURNAMENT_STATUS_UPDATED",
      actorUserId: user.userId,
      actorRole: user.role,
      deviceId: user.deviceId,
      oldValue: { status: previousStatus },
      newValue: { status: input.status },
      reason: input.reason,
      correlationId: randomUUID(),
      causationId: null,
      eventSeq: null
    });

    await connection.commit();
    return {
      ok: true,
      tournament: {
        tournamentId: existing.tournament_id,
        name: existing.name,
        previousStatus,
        status: input.status
      }
    };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}
