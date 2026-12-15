import { randomUUID } from "node:crypto";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import type { Pool, RowDataPacket } from "mysql2/promise";
import { z } from "zod";
import {
  localManualRulesSchema,
  reasonCodes,
  type AuthenticatedUser
} from "@basket-scoreboard/api-contracts";
import { apiError } from "../errors/apiErrors.js";
import { invalidateTournamentPublicCaches } from "../lib/swrCache.js";
import { insertAuditLog } from "../matchEventStore/auditRepository.js";
import { getCourtOperationsOverview } from "../tournaments/courtOperationsService.js";
import {
  localScoreOptions,
  localStarterCount,
  resolveTournamentMatchRules
} from "../tournaments/localManualRulesEngine.js";
import { getPublishedLocalResult, publishLocalResult } from "../tournaments/localPublicationService.js";
import { syncTournamentPlayoffAssignments } from "../tournaments/tournamentPlayoffSyncService.js";

type TournamentMetaRow = RowDataPacket & {
  tournament_id: string;
  name: string;
  status: string;
  metadata: unknown;
};

type MatchRulesRow = RowDataPacket & {
  match_id: string;
  tournament_id: string | null;
  match_metadata: unknown;
  tournament_metadata: unknown;
};

const createLocalManualMatchBodySchema = z.object({
  tournamentId: z.string().trim().min(1),
  homeTeamId: z.string().trim().min(1),
  awayTeamId: z.string().trim().min(1),
  courtId: z.string().trim().min(1).nullable().optional(),
  scheduledAt: z.string().trim().min(1).nullable().optional(),
  roundLabel: z.string().trim().max(120).nullable().optional(),
  rules: localManualRulesSchema.optional()
});

function parseMetadata(raw: unknown): Record<string, unknown> {
  if (!raw) return {};
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" && !Array.isArray(parsed)
        ? (parsed as Record<string, unknown>)
        : {};
    } catch {
      return {};
    }
  }
  return typeof raw === "object" && !Array.isArray(raw)
    ? (raw as Record<string, unknown>)
    : {};
}

export function registerLocalManualRoutes(
  app: FastifyInstance,
  pool: Pool,
  auth: {
    requireAuth: (request: FastifyRequest, reply: FastifyReply) => Promise<unknown>;
    requireCsrf: (request: FastifyRequest, reply: FastifyReply) => Promise<unknown>;
  }
) {
  function requireAdmin(request: FastifyRequest, reply: FastifyReply): AuthenticatedUser | null {
    const user = request.user as AuthenticatedUser | undefined;
    if (!user || (user.role !== "ADMIN" && user.role !== "SUPER_ADMIN")) {
      void reply.status(403).send(apiError(reasonCodes.FORBIDDEN, "Admin role is required"));
      return null;
    }
    return user;
  }

  // 1. GET /api/v1/tournaments/:tournamentId/court-operations
  app.get<{ Params: { tournamentId: string } }>(
    "/api/v1/tournaments/:tournamentId/court-operations",
    { preHandler: [auth.requireAuth] },
    async (request, reply) => {
      if (!requireAdmin(request, reply)) return;
      const tournamentId = request.params.tournamentId?.trim();
      if (!tournamentId) {
        return reply
          .status(400)
          .send(apiError(reasonCodes.VALIDATION_ERROR, "tournamentId is required"));
      }
      const overview = await getCourtOperationsOverview(pool, { tournamentId });
      return { ok: true, data: overview };
    }
  );

  // 2. GET /api/v1/tournaments/:tournamentId/local-manual/status
  app.get<{ Params: { tournamentId: string } }>(
    "/api/v1/tournaments/:tournamentId/local-manual/status",
    { preHandler: [auth.requireAuth] },
    async (request, reply) => {
      if (!requireAdmin(request, reply)) return;
      const tournamentId = request.params.tournamentId?.trim();
      if (!tournamentId) {
        return reply
          .status(400)
          .send(apiError(reasonCodes.VALIDATION_ERROR, "tournamentId is required"));
      }

      const [rows] = await pool.query<TournamentMetaRow[]>(
        "SELECT tournament_id, name, status, metadata FROM tournaments WHERE tournament_id = ? LIMIT 1",
        [tournamentId]
      );
      const tournament = rows[0];
      if (!tournament) {
        return reply.status(404).send(apiError(reasonCodes.MATCH_NOT_FOUND, "Tournament not found"));
      }

      const metadata = parseMetadata(tournament.metadata);
      const localRules = resolveTournamentMatchRules(metadata);
      let publishedResult: Awaited<ReturnType<typeof getPublishedLocalResult>> = null;
      try {
        publishedResult = await getPublishedLocalResult(pool, tournamentId);
      } catch {
        publishedResult = null;
      }

      return {
        ok: true,
        data: {
          tournamentId: tournament.tournament_id,
          name: tournament.name,
          status: tournament.status,
          hasLocalRulesDraft: Boolean(metadata.localRulesDraft),
          localRules,
          publishedResult
        }
      };
    }
  );

  // 3. POST /api/v1/tournaments/:tournamentId/local-manual/sync-playoffs
  app.post<{ Params: { tournamentId: string } }>(
    "/api/v1/tournaments/:tournamentId/local-manual/sync-playoffs",
    { preHandler: [auth.requireAuth, auth.requireCsrf] },
    async (request, reply) => {
      if (!requireAdmin(request, reply)) return;
      const tournamentId = request.params.tournamentId?.trim();
      if (!tournamentId) {
        return reply
          .status(400)
          .send(apiError(reasonCodes.VALIDATION_ERROR, "tournamentId is required"));
      }

      const result = await syncTournamentPlayoffAssignments(pool, tournamentId);
      invalidateTournamentPublicCaches(tournamentId, pool);
      return { ok: true, data: { tournamentId, ...result } };
    }
  );

  // 4. POST /api/v1/tournaments/:tournamentId/local-manual/publish
  app.post<{ Params: { tournamentId: string } }>(
    "/api/v1/tournaments/:tournamentId/local-manual/publish",
    { preHandler: [auth.requireAuth, auth.requireCsrf] },
    async (request, reply) => {
      const user = requireAdmin(request, reply);
      if (!user) return;
      const tournamentId = request.params.tournamentId?.trim();
      if (!tournamentId) {
        return reply
          .status(400)
          .send(apiError(reasonCodes.VALIDATION_ERROR, "tournamentId is required"));
      }

      const result = await publishLocalResult(pool, tournamentId, user);
      if (!result.ok) {
        return reply.status(409).send(apiError(reasonCodes.VALIDATION_ERROR, result.message));
      }

      invalidateTournamentPublicCaches(tournamentId, pool);
      return {
        ok: true,
        data: {
          tournamentId,
          publishedAt: result.publishedAt
        }
      };
    }
  );

  // 5. GET /api/v1/matches/:matchId/local-manual/rules
  app.get<{ Params: { matchId: string } }>(
    "/api/v1/matches/:matchId/local-manual/rules",
    { preHandler: [auth.requireAuth] },
    async (request, reply) => {
      const matchId = request.params.matchId?.trim();
      if (!matchId) {
        return reply
          .status(400)
          .send(apiError(reasonCodes.VALIDATION_ERROR, "matchId is required"));
      }

      const [rows] = await pool.query<MatchRulesRow[]>(
        `SELECT m.match_id, m.tournament_id, m.metadata AS match_metadata, t.metadata AS tournament_metadata
         FROM matches m
         LEFT JOIN tournaments t ON t.tournament_id = m.tournament_id
         WHERE m.match_id = ?
         LIMIT 1`,
        [matchId]
      );
      const row = rows[0];
      if (!row) {
        return reply.status(404).send(apiError(reasonCodes.MATCH_NOT_FOUND, "Match not found"));
      }

      const matchMeta = parseMetadata(row.match_metadata);
      const tournamentMeta = parseMetadata(row.tournament_metadata);
      const directRules =
        matchMeta.localManualRules && localManualRulesSchema.safeParse(matchMeta.localManualRules).success
          ? localManualRulesSchema.parse(matchMeta.localManualRules)
          : null;
      const resolvedRules = directRules ?? resolveTournamentMatchRules(tournamentMeta);

      return {
        ok: true,
        data: {
          matchId: row.match_id,
          tournamentId: row.tournament_id,
          localManualRules: resolvedRules,
          starterCount: resolvedRules ? localStarterCount(resolvedRules) : 5,
          scoreOptions: resolvedRules ? localScoreOptions(resolvedRules) : [1, 2, 3]
        }
      };
    }
  );

  // 6. POST /api/v1/matches/local-manual
  app.post(
    "/api/v1/matches/local-manual",
    { preHandler: [auth.requireAuth, auth.requireCsrf] },
    async (request, reply) => {
      const user = requireAdmin(request, reply);
      if (!user) return;

      const parsed = createLocalManualMatchBodySchema.safeParse(request.body);
      if (!parsed.success) {
        return reply
          .status(400)
          .send(
            apiError(
              reasonCodes.VALIDATION_ERROR,
              "Invalid local manual match payload",
              parsed.error.flatten()
            )
          );
      }

      const { tournamentId, homeTeamId, awayTeamId, courtId, scheduledAt, roundLabel, rules } =
        parsed.data;

      if (homeTeamId === awayTeamId) {
        return reply
          .status(400)
          .send(apiError(reasonCodes.VALIDATION_ERROR, "Home and away teams must be distinct"));
      }

      const [tournaments] = await pool.query<TournamentMetaRow[]>(
        "SELECT tournament_id, name, status, metadata FROM tournaments WHERE tournament_id = ? LIMIT 1",
        [tournamentId]
      );
      const tournament = tournaments[0];
      if (!tournament) {
        return reply.status(404).send(apiError(reasonCodes.MATCH_NOT_FOUND, "Tournament not found"));
      }

      const matchId = randomUUID();
      const resolvedRules = rules ?? resolveTournamentMatchRules(parseMetadata(tournament.metadata));
      const matchMetadata = {
        localManual: true,
        ...(roundLabel ? { roundLabel } : {}),
        ...(resolvedRules ? { localManualRules: resolvedRules } : {})
      };

      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        await connection.query(
          `INSERT INTO matches
             (match_id, tournament_id, home_team_id, away_team_id, court_id, scheduled_at, status, metadata)
           VALUES (?, ?, ?, ?, ?, ?, 'SCHEDULED', ?)`,
          [
            matchId,
            tournamentId,
            homeTeamId,
            awayTeamId,
            courtId ?? null,
            scheduledAt ? new Date(scheduledAt) : null,
            JSON.stringify(matchMetadata)
          ]
        );
        await insertAuditLog(connection, {
          entityType: "match",
          entityId: matchId,
          action: "LOCAL_MANUAL_MATCH_CREATED",
          actorUserId: user.userId,
          actorRole: user.role,
          deviceId: user.deviceId,
          oldValue: null,
          newValue: { tournamentId, homeTeamId, awayTeamId, courtId: courtId ?? null },
          reason: null,
          correlationId: randomUUID(),
          causationId: null,
          eventSeq: null
        });
        await connection.commit();
      } catch (error) {
        await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }

      invalidateTournamentPublicCaches(tournamentId, pool);
      return reply.status(201).send({
        ok: true,
        data: {
          matchId,
          tournamentId,
          homeTeamId,
          awayTeamId,
          courtId: courtId ?? null,
          status: "SCHEDULED",
          localManualRules: resolvedRules
        }
      });
    }
  );
}
