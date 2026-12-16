import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { performance } from "node:perf_hooks";
import type { Pool } from "mysql2/promise";
import {
  addScoreCommandSchema,
  addPlayerFoulCommandSchema,
  addTeamFoulCommandSchema,
  alphaCorrectionCommandSchema,
  applyScoreCorrectionCommandSchema,
  auditLogQuerySchema,
  correctionRequestCommandSchema,
  createMatchSchema,
  eligibleCorrectionEventsQuerySchema,
  gameClockSetCommandSchema,
  gameClockStartCommandSchema,
  gameClockStopCommandSchema,
  lifecycleCommandSchema,
  matchDisplayOverrideSchema,
  reasonCodes,
  replayQuerySchema,
  rejectCorrectionCommandSchema,
  recordHeadCoachTechnicalFoulCommandSchema,
  recordAssistantCoachBenchTechnicalFoulCommandSchema,
  recordPlayerTechnicalFoulCommandSchema,
  setMatchHeadCoachDesignationCommandSchema,
  createMatchAssistantCoachDesignationCommandSchema,
  shotClockResetCommandSchema,
  shotClockSetCommandSchema,
  syncQuerySchema,
  timeoutEndCommandSchema,
  timeoutGrantCommandSchema,
  timeoutOpportunityFactCommandSchema,
  timeoutOpportunityCorrectionCommandSchema
} from "@basket-scoreboard/api-contracts";
import { appendScoreAddedCommand } from "../matchEventStore/appendScoreCommand.js";
import { getSwrCached, invalidateMatchPublicCaches } from "../lib/swrCache.js";
import { appendTimeoutOpportunityFactCommand } from "../matchEventStore/appendTimeoutOpportunityFactCommand.js";
import { appendTimeoutOpportunityCorrectionCommand } from "../matchEventStore/appendTimeoutOpportunityCorrectionCommand.js";
import {
  appendGameClockSetCommand,
  appendGameClockStartCommand,
  appendGameClockStopCommand,
  appendShotClockResetCommand,
  appendShotClockSetCommand
} from "../matchEventStore/appendClockCommand.js";
import {
  appendHeadCoachTechnicalFoulCommand
} from "../matchEventStore/appendHeadCoachTechnicalFoulCommand.js";
import { appendAssistantCoachBenchTechnicalFoulCommand } from "../matchEventStore/appendAssistantCoachBenchTechnicalFoulCommand.js";
import {
  appendPlayerFoulAddedCommand,
  appendPlayerTechnicalFoulCommand,
  appendTeamFoulAddedCommand
} from "../matchEventStore/appendFoulCommand.js";
import {
  appendTimeoutEndCommand,
  appendTimeoutGrantCommand
} from "../matchEventStore/appendTimeoutCommand.js";
import {
  appendMatchFinishedCommand,
  appendMatchStartedCommand,
  appendOvertimeStartedCommand,
  appendPeriodEndedCommand,
  appendPeriodStartedCommand
} from "../matchEventStore/appendLifecycleCommand.js";
import {
  appendAlphaCorrection,
  listEligibleCorrectionEvents,
  applyScoreCorrection,
  listCorrectionsForMatch,
  rejectScoreCorrection,
  requestScoreCorrection
} from "../matchEventStore/correctionCommands.js";
import { createMatch } from "../matchEventStore/createMatch.js";
import {
  getScoreboardProjection,
  getScoreboardProjectionView,
  listMatchEvents
} from "../matchEventStore/repositories.js";
import { getMatchSummary, getPublicMatchSummary } from "../matchEventStore/summaryService.js";
import { getMatchReplay, getMatchStateAtSequence } from "../matchEventStore/replayService.js";
import { getMatchAuditLog } from "../matchEventStore/auditLogService.js";
import { getMatchSync } from "../matchEventStore/syncService.js";
import { createOrReuseSmokeMatch } from "../smoke/smokeMatch.js";
import type { AuthenticatedUser } from "../auth/sessionAuth.js";
import { apiError } from "../errors/apiErrors.js";
import type { ProjectionRealtime } from "../realtime/projectionRealtime.js";
import {
  getMatchDisplayOverride,
  resolvePublicDisplayTheme,
  saveMatchDisplayOverride
} from "../displayThemes/displayThemeService.js";
import { toPublicScoreboardProjection } from "../publicScoreboard/publicScoreboardProjection.js";
import { resolvePublicMatchMetadata } from "../publicScoreboard/publicMatchMetadata.js";
import { matchCommandPermissions } from "../auth/operatorPermissionPolicy.js";
import { buildEffectiveMatchAccess, matchExists } from "../auth/effectiveMatchAccess.js";
import { createMatchAssistantCoachDesignationCommand, setMatchHeadCoachDesignationCommand } from "../matchEventStore/setupCommands.js";

export function registerMatchRoutes(
  app: FastifyInstance,
  pool: Pool,
  auth: {
    requireAuth: (request: FastifyRequest, reply: FastifyReply) => Promise<unknown>;
    requirePermission: (
      permission: "match.create"
    ) => (request: FastifyRequest, reply: FastifyReply) => Promise<unknown>;
    requireMatchPermission: (
      permission:
        | "match.read"
        | "match.score.operate"
        | "match.foul.operate"
        | "match.clock.game.operate"
        | "match.clock.shot.operate"
        | "match.timeout.operate"
        | "match.lifecycle.operate"
        | "match.correction.request"
        | "match.correction.apply"
        | "match.correction.reject"
        | "match.audit.read",
      getMatchId: (request: FastifyRequest) => string
    ) => (request: FastifyRequest, reply: FastifyReply) => Promise<unknown>;
    requireProtectedRosterAccess: (getMatchId: (request: FastifyRequest) => string) => (request: FastifyRequest, reply: FastifyReply) => Promise<unknown>;
    requireCsrf: (request: FastifyRequest, reply: FastifyReply) => Promise<unknown>;
  },
  realtime: ProjectionRealtime
) {
  function requireAdmin(request: FastifyRequest, reply: FastifyReply) {
    const user = request.user as AuthenticatedUser;
    if (user.role !== "ADMIN" && user.role !== "SUPER_ADMIN") {
      void reply.status(403).send(apiError(reasonCodes.FORBIDDEN, "Admin role is required"));
      return false;
    }
    return true;
  }

  app.post<{ Params: { matchId: string } }>(
    "/api/v1/matches/:matchId/head-coach-designation",
    {
      preHandler: [
        auth.requireAuth,
        auth.requireMatchPermission("match.foul.operate", (request) =>
          (request.params as { matchId: string }).matchId
        ),
        auth.requireCsrf
      ]
    },
    async (request, reply) => {
      const command = setMatchHeadCoachDesignationCommandSchema.parse(request.body);
      const matchId = request.params.matchId;
      if (command.matchId !== matchId) {
        return reply.status(400).send(apiError(reasonCodes.VALIDATION_ERROR, "Command matchId must match the route"));
      }

      const result = await setMatchHeadCoachDesignationCommand({
        pool,
        command,
        user: request.user!
      });
      return reply.send(result);
    }
  );

  app.post<{ Params: { matchId: string } }>(
    "/api/v1/matches/:matchId/assistant-coach-designation",
    { preHandler: [auth.requireAuth, auth.requireMatchPermission("match.foul.operate", (request) => (request.params as { matchId: string }).matchId), auth.requireCsrf] },
    async (request, reply) => {
      const command = createMatchAssistantCoachDesignationCommandSchema.parse(request.body);
      if (command.matchId !== request.params.matchId) return reply.status(400).send(apiError(reasonCodes.VALIDATION_ERROR, "Command matchId must match the route"));
      return reply.send(await createMatchAssistantCoachDesignationCommand({ pool, command, user: request.user! }));
    }
  );

  app.post(
    "/api/v1/matches",
    {
      preHandler: [auth.requireAuth, auth.requirePermission("match.create"), auth.requireCsrf]
    },
    async (request, reply) => {
      const input = createMatchSchema.parse(request.body);
      const result = await createMatch({ pool, input });

      return reply.status(201).send(result);
    }
  );

  app.post(
    "/api/v1/matches/smoke",
    {
      preHandler: [auth.requireAuth, auth.requirePermission("match.create"), auth.requireCsrf]
    },
    async (request, reply) => {
      const user = request.user as AuthenticatedUser;

      if (user.role !== "ADMIN" && user.role !== "SUPER_ADMIN") {
        return reply.status(403).send(apiError(reasonCodes.FORBIDDEN, "Admin role is required"));
      }

      if (process.env.SMOKE_TEST_ENABLED !== "true") {
        return reply
          .status(403)
          .send(apiError(reasonCodes.FORBIDDEN, "Smoke match creation is disabled"));
      }

      const result = await createOrReuseSmokeMatch({ pool });

      return {
        ok: true,
        data: result
      };
    }
  );

  app.get<{ Params: { matchId: string } }>(
    "/api/v1/matches/:matchId/effective-access",
    {
      preHandler: [
        auth.requireAuth,
        auth.requireMatchPermission("match.read", (request) => (request.params as { matchId: string }).matchId)
      ]
    },
    async (request, reply) => {
      if (!(await matchExists(pool, request.params.matchId))) {
        return reply.status(404).send(apiError(reasonCodes.MATCH_NOT_FOUND, "Match was not found"));
      }

      return {
        ok: true,
        data: await buildEffectiveMatchAccess(pool, request.user as AuthenticatedUser, request.params.matchId)
      };
    }
  );

  app.get<{ Params: { matchId: string } }>(
    "/api/v1/matches/:matchId/state",
    {
      preHandler: [
        auth.requireAuth,
        auth.requireMatchPermission("match.read", (request) => (request.params as { matchId: string }).matchId)
      ]
    },
    async (request) => {
      const connection = await pool.getConnection();

      try {
        return await getScoreboardProjection(connection, request.params.matchId);
      } finally {
        connection.release();
      }
    }
  );

  app.get<{ Params: { matchId: string } }>(
    "/api/v1/matches/:matchId/projection",
    {
      preHandler: [
        auth.requireAuth,
        auth.requireMatchPermission("match.read", (request) => (request.params as { matchId: string }).matchId)
      ]
    },
    async (request, reply) => {
      const connection = await pool.getConnection();

      try {
        const projection = await getScoreboardProjectionView(connection, request.params.matchId);

        if (!projection) {
          return reply.status(404).send(apiError(reasonCodes.MATCH_NOT_FOUND, "Match projection was not found"));
        }

        return projection;
      } finally {
        connection.release();
      }
    }
  );

  app.get<{ Params: { matchId: string } }>(
    "/api/v1/matches/:matchId/events",
    {
      preHandler: [
        auth.requireAuth,
        auth.requireProtectedRosterAccess((request) => (request.params as { matchId: string }).matchId)
      ]
    },
    async (request) => {
      const connection = await pool.getConnection();

      try {
        return await listMatchEvents(connection, request.params.matchId);
      } finally {
        connection.release();
      }
    }
  );

  app.get<{ Params: { matchId: string } }>(
    "/api/v1/matches/:matchId/summary",
    {
      preHandler: [
        auth.requireAuth,
        auth.requireProtectedRosterAccess((request) => (request.params as { matchId: string }).matchId)
      ]
    },
    async (request, reply) => {
      const summary = await getMatchSummary({ pool, matchId: request.params.matchId });

      if (!summary) {
        return reply.status(404).send(apiError(reasonCodes.MATCH_NOT_FOUND, "Match summary was not found"));
      }

      return summary;
    }
  );

  app.get<{ Params: { matchId: string }; Querystring: { group?: string; limit?: string; afterSeq?: string; beforeSeq?: string } }>(
    "/api/v1/matches/:matchId/replay",
    {
      preHandler: [
        auth.requireAuth,
        auth.requireProtectedRosterAccess((request) => (request.params as { matchId: string }).matchId)
      ]
    },
    async (request, reply) => {
      const query = replayQuerySchema.parse(request.query);
      const replay = await getMatchReplay({ pool, matchId: request.params.matchId, query });

      if (!replay) {
        return reply.status(404).send(apiError(reasonCodes.MATCH_NOT_FOUND, "Match replay was not found"));
      }

      return replay;
    }
  );

  app.get<{ Params: { matchId: string; seq: string } }>(
    "/api/v1/matches/:matchId/replay/state-at/:seq",
    {
      preHandler: [
        auth.requireAuth,
        auth.requireProtectedRosterAccess((request) => (request.params as { matchId: string }).matchId)
      ]
    },
    async (request, reply) => {
      const parsedSeq = Number(request.params.seq);
      if (!Number.isSafeInteger(parsedSeq) || parsedSeq < 0) {
        return reply
          .status(400)
          .send(apiError(reasonCodes.VALIDATION_ERROR, "Sequence must be a non-negative integer"));
      }
      const stateAt = await getMatchStateAtSequence({
        pool,
        matchId: request.params.matchId,
        targetSeq: parsedSeq
      });
      if (!stateAt) {
        return reply
          .status(404)
          .send(apiError(reasonCodes.MATCH_NOT_FOUND, "Match replay state was not found"));
      }
      return stateAt;
    }
  );

  app.get<{
    Params: { matchId: string };
    Querystring: {
      group?: string;
      limit?: string;
      afterSeq?: string;
      beforeSeq?: string;
      actorId?: string;
      eventType?: string;
      hasReason?: string;
    };
  }>(
    "/api/v1/matches/:matchId/audit-log",
    {
      preHandler: [
        auth.requireAuth,
        auth.requireMatchPermission("match.audit.read", (request) => (request.params as { matchId: string }).matchId)
      ]
    },
    async (request, reply) => {
      const query = auditLogQuerySchema.parse(request.query);
      const auditLog = await getMatchAuditLog({ pool, matchId: request.params.matchId, query });

      if (!auditLog) {
        return reply.status(404).send(apiError(reasonCodes.MATCH_NOT_FOUND, "Match audit log was not found"));
      }

      return auditLog;
    }
  );

  app.get<{ Params: { matchId: string }; Querystring: { lastEventSeq?: string } }>(
    "/api/v1/matches/:matchId/sync",
    {
      preHandler: [
        auth.requireAuth,
        auth.requireProtectedRosterAccess((request) => (request.params as { matchId: string }).matchId)
      ]
    },
    async (request) => {
      const query = syncQuerySchema.parse(request.query);

      return getMatchSync({
        pool,
        matchId: request.params.matchId,
        lastEventSeq: query.lastEventSeq
      });
    }
  );

  app.get<{ Params: { matchId: string } }>(
    "/api/v1/public/matches/:matchId/summary",
    {
      config: { publicRoute: true, authRequired: false, csrfRequired: false }
    },
    async (request, reply) => {
      const summary = await getPublicMatchSummary({ pool, matchId: request.params.matchId });
      if (!summary) {
        return reply.status(404).send(apiError(reasonCodes.MATCH_NOT_FOUND, "Public match summary is not available"));
      }
      return summary;
    }
  );

  const publicMetaCache = new Map<string, { value: Awaited<ReturnType<typeof resolvePublicMatchMetadata>> | undefined; expiresAt: number }>();
  const publicThemeCache = new Map<string, { value: Awaited<ReturnType<typeof resolvePublicDisplayTheme>> | null; expiresAt: number }>();
  const PUBLIC_AUX_CACHE_TTL_MS = 5_000;

  app.get<{ Params: { matchId: string } }>(
    "/api/v1/public/matches/:matchId/scoreboard",
    async (request, reply) => {
      const { matchId } = request.params;
      try {
        const payload = await getSwrCached(
          `public:scoreboard:${matchId}:default`,
          async () => {
            const connection = await pool.getConnection();
            try {
              const projection = await getScoreboardProjectionView(connection, matchId);
              if (!projection) {
                return undefined;
              }

              const now = Date.now();
              let matchMetadata: Awaited<ReturnType<typeof resolvePublicMatchMetadata>> | undefined;
              const cachedMeta = publicMetaCache.get(matchId);
              if (cachedMeta && cachedMeta.expiresAt > now) {
                matchMetadata = cachedMeta.value;
              } else {
                try {
                  matchMetadata = await resolvePublicMatchMetadata(connection, matchId);
                  publicMetaCache.set(matchId, { value: matchMetadata, expiresAt: now + PUBLIC_AUX_CACHE_TTL_MS });
                } catch (metadataError) {
                  request.log.warn(
                    {
                      err: metadataError,
                      matchId,
                      route: "GET /api/v1/public/matches/:matchId/scoreboard"
                    },
                    "Public match metadata could not be resolved; omitting optional metadata"
                  );
                }
              }

              let displayTheme: Awaited<ReturnType<typeof resolvePublicDisplayTheme>> | null = null;
              const cachedTheme = publicThemeCache.get(matchId);
              if (cachedTheme && cachedTheme.expiresAt > now) {
                displayTheme = cachedTheme.value;
              } else {
                try {
                  displayTheme = await resolvePublicDisplayTheme(pool, matchId);
                  publicThemeCache.set(matchId, { value: displayTheme, expiresAt: now + PUBLIC_AUX_CACHE_TTL_MS });
                } catch (themeError) {
                  request.log.warn(
                    {
                      err: themeError,
                      matchId,
                      route: "GET /api/v1/public/matches/:matchId/scoreboard"
                    },
                    "Public display theme could not be resolved; using default arena theme"
                  );
                  displayTheme = null;
                }
              }

              return toPublicScoreboardProjection(
                {
                  ...projection,
                  displayTheme
                },
                matchMetadata
              );
            } finally {
              connection.release();
            }
          },
          { ttlMs: 1_000, staleMaxMs: 5_000, scope: pool }
        );

        if (!payload) {
          return reply.status(404).send(apiError(reasonCodes.MATCH_NOT_FOUND, "Match projection was not found"));
        }

        reply.header("Cache-Control", "public, max-age=1, stale-while-revalidate=5");
        return payload;
      } catch (error) {
        request.log.error(
          {
            err: error,
            matchId,
            route: "GET /api/v1/public/matches/:matchId/scoreboard"
          },
          "Public scoreboard read failed"
        );
        return reply.status(500).send(apiError(reasonCodes.INTERNAL_ERROR, "Public scoreboard could not be loaded"));
      }
    }
  );

  app.get<{ Params: { matchId: string } }>(
    "/api/v1/matches/:matchId/display-override",
    {
      preHandler: [auth.requireAuth]
    },
    async (request, reply) => {
      if (!requireAdmin(request, reply)) {
        return;
      }

      const result = await getMatchDisplayOverride(pool, request.params.matchId);
      if (!result.ok) {
        return reply.status(result.statusCode).send(apiError(result.reasonCode, result.message));
      }

      return {
        ok: true,
        data: { override: result.value }
      };
    }
  );

  app.put<{ Params: { matchId: string } }>(
    "/api/v1/matches/:matchId/display-override",
    {
      preHandler: [auth.requireAuth, auth.requireCsrf]
    },
    async (request, reply) => {
      if (!requireAdmin(request, reply)) {
        return;
      }

      const input = matchDisplayOverrideSchema.parse(request.body);
      const result = await saveMatchDisplayOverride(pool, request.params.matchId, input, request.user!.userId);
      if (!result.ok) {
        return reply.status(result.statusCode).send(apiError(result.reasonCode, result.message));
      }

      publicThemeCache.delete(request.params.matchId);
      invalidateMatchPublicCaches(request.params.matchId, { scope: pool });
      return {
        ok: true,
        data: { override: result.value }
      };
    }
  );

  app.post<{ Params: { matchId: string } }>(
    "/api/v1/matches/:matchId/commands/score/add",
    {
      preHandler: [
        auth.requireAuth,
        auth.requireCsrf,
        async (request) => {
          (request as FastifyRequest & { scoreCommandStartedAt?: number }).scoreCommandStartedAt = performance.now();
        },
        auth.requireMatchPermission(
          matchCommandPermissions.score,
          (request) => (request.params as { matchId: string }).matchId
        )
      ]
    },
    async (request, reply) => {
      const command = addScoreCommandSchema.parse(request.body);

      if (command.matchId !== request.params.matchId) {
        return reply.send({
          status: "REJECTED",
          commandId: command.commandId,
          matchId: command.matchId,
          currentSeq: 0,
          appendedEvents: [],
          reasonCode: reasonCodes.MATCH_NOT_FOUND,
          message: "Path matchId does not match command envelope matchId"
        });
      }

      const result = await appendScoreAddedCommand({
        pool,
        command,
        user: request.user!,
        logger: request.log,
        authRbacMs: performance.now() - ((request as FastifyRequest & { scoreCommandStartedAt?: number }).scoreCommandStartedAt ?? performance.now())
      });

      await emitProjectionUpdateForAcceptedCommand(pool, realtime, result.matchId, result.status);
      return reply.send(result);
    }
  );

  app.post<{ Params: { matchId: string } }>(
    "/api/v1/matches/:matchId/commands/foul/player/technical",
    {
      preHandler: [
        auth.requireAuth,
        auth.requireCsrf,
        auth.requireMatchPermission(
          matchCommandPermissions.foul,
          (request) => (request.params as { matchId: string }).matchId
        )
      ]
    },
    async (request, reply) => {
      const command = recordPlayerTechnicalFoulCommandSchema.parse(request.body);
      if (command.matchId !== request.params.matchId) {
        return reply.send({
          status: "REJECTED",
          commandId: command.commandId,
          matchId: command.matchId,
          currentSeq: 0,
          appendedEvents: [],
          reasonCode: reasonCodes.MATCH_NOT_FOUND,
          message: "Path matchId does not match command envelope matchId"
        });
      }
      const result = await appendPlayerTechnicalFoulCommand({
        pool,
        command,
        user: request.user!
      });
      await emitProjectionUpdateForAcceptedCommand(pool, realtime, result.matchId, result.status);
      return reply.send(result);
    }
  );

  app.post<{ Params: { matchId: string } }>(
    "/api/v1/matches/:matchId/commands/foul/head-coach/technical",
    {
      preHandler: [
        auth.requireAuth,
        auth.requireCsrf,
        auth.requireMatchPermission(
          matchCommandPermissions.foul,
          (request) => (request.params as { matchId: string }).matchId
        )
      ]
    },
    async (request, reply) => {
      const command = recordHeadCoachTechnicalFoulCommandSchema.parse(request.body);
      if (command.matchId !== request.params.matchId) {
        return reply.send(commandMatchIdMismatch(command));
      }

      const result = await appendHeadCoachTechnicalFoulCommand({
        pool,
        command,
        user: request.user!
      });
      await emitProjectionUpdateForAcceptedCommand(pool, realtime, result.matchId, result.status);
      return reply.send(result);
    }
  );

  app.post<{ Params: { matchId: string } }>(
    "/api/v1/matches/:matchId/commands/foul/assistant-coach/bench-technical",
    { preHandler: [auth.requireAuth, auth.requireCsrf, auth.requireMatchPermission(matchCommandPermissions.foul, (request) => (request.params as { matchId: string }).matchId)] },
    async (request, reply) => {
      const command = recordAssistantCoachBenchTechnicalFoulCommandSchema.parse(request.body);
      if (command.matchId !== request.params.matchId) return reply.send(commandMatchIdMismatch(command));
      const result = await appendAssistantCoachBenchTechnicalFoulCommand({ pool, command, user: request.user! });
      await emitProjectionUpdateForAcceptedCommand(pool, realtime, result.matchId, result.status);
      return reply.send(result);
    }
  );

  app.post<{ Params: { matchId: string } }>(
    "/api/v1/matches/:matchId/commands/foul/team/add",
    {
      preHandler: [
        auth.requireAuth,
        auth.requireCsrf,
        auth.requireMatchPermission(
          matchCommandPermissions.foul,
          (request) => (request.params as { matchId: string }).matchId
        )
      ]
    },
    async (request, reply) => {
      const command = addTeamFoulCommandSchema.parse(request.body);

      if (command.matchId !== request.params.matchId) {
        return reply.send({
          status: "REJECTED",
          commandId: command.commandId,
          matchId: command.matchId,
          currentSeq: 0,
          appendedEvents: [],
          reasonCode: reasonCodes.MATCH_NOT_FOUND,
          message: "Path matchId does not match command envelope matchId"
        });
      }

      const result = await appendTeamFoulAddedCommand({
        pool,
        command,
        user: request.user!
      });

      await emitProjectionUpdateForAcceptedCommand(pool, realtime, result.matchId, result.status);
      return reply.send(result);
    }
  );

  app.post<{ Params: { matchId: string } }>(
    "/api/v1/matches/:matchId/commands/foul/player/add",
    {
      preHandler: [
        auth.requireAuth,
        auth.requireCsrf,
        auth.requireMatchPermission(
          matchCommandPermissions.foul,
          (request) => (request.params as { matchId: string }).matchId
        )
      ]
    },
    async (request, reply) => {
      const command = addPlayerFoulCommandSchema.parse(request.body);

      if (command.matchId !== request.params.matchId) {
        return reply.send({
          status: "REJECTED",
          commandId: command.commandId,
          matchId: command.matchId,
          currentSeq: 0,
          appendedEvents: [],
          reasonCode: reasonCodes.MATCH_NOT_FOUND,
          message: "Path matchId does not match command envelope matchId"
        });
      }

      const result = await appendPlayerFoulAddedCommand({
        pool,
        command,
        user: request.user!
      });

      await emitProjectionUpdateForAcceptedCommand(pool, realtime, result.matchId, result.status);
      return reply.send(result);
    }
  );

  const gameClockPreHandlers = [
    auth.requireAuth,
    auth.requireCsrf,
    auth.requireMatchPermission(
      matchCommandPermissions.gameClock,
      (request: FastifyRequest) => (request.params as { matchId: string }).matchId
    )
  ];

  const shotClockPreHandlers = [
    auth.requireAuth,
    auth.requireCsrf,
    auth.requireMatchPermission(
      matchCommandPermissions.shotClock,
      (request: FastifyRequest) => (request.params as { matchId: string }).matchId
    )
  ];

  const timeoutPreHandlers = [
    auth.requireAuth,
    auth.requireCsrf,
    auth.requireMatchPermission(
      matchCommandPermissions.timeout,
      (request: FastifyRequest) => (request.params as { matchId: string }).matchId
    )
  ];

  app.post<{ Params: { matchId: string } }>(
    "/api/v1/matches/:matchId/commands/timeout-opportunity/fact",
    { preHandler: [auth.requireAuth, auth.requireCsrf, auth.requireMatchPermission("match.correction.request", (request) => (request.params as { matchId: string }).matchId)] },
    async (request, reply) => {
      const command = timeoutOpportunityFactCommandSchema.parse(request.body);
      if (command.matchId !== request.params.matchId) return reply.send(commandMatchIdMismatch(command));
      const result = await appendTimeoutOpportunityFactCommand({ pool, command, user: request.user! });
      await emitProjectionUpdateForAcceptedCommand(pool, realtime, result.matchId, result.status);
      return reply.send(result);
    }
  );

  app.post<{ Params: { matchId: string } }>(
    "/api/v1/matches/:matchId/commands/timeout-opportunity/correct",
    { preHandler: [auth.requireAuth, auth.requireCsrf, auth.requireMatchPermission("match.correction.request", (request) => (request.params as { matchId: string }).matchId)] },
    async (request, reply) => {
      const command = timeoutOpportunityCorrectionCommandSchema.parse(request.body);
      if (command.matchId !== request.params.matchId) return reply.send(commandMatchIdMismatch(command));
      const result = await appendTimeoutOpportunityCorrectionCommand({ pool, command, user: request.user! });
      await emitProjectionUpdateForAcceptedCommand(pool, realtime, result.matchId, result.status);
      return reply.send(result);
    }
  );

  const lifecyclePreHandlers = [
    auth.requireAuth,
    auth.requireCsrf,
    auth.requireMatchPermission(
      matchCommandPermissions.lifecycle,
      (request: FastifyRequest) => (request.params as { matchId: string }).matchId
    )
  ];

  app.post<{ Params: { matchId: string } }>(
    "/api/v1/matches/:matchId/commands/clock/game/start",
    { preHandler: gameClockPreHandlers },
    async (request, reply) => {
      const command = gameClockStartCommandSchema.parse(request.body);

      if (command.matchId !== request.params.matchId) {
        return reply.send(commandMatchIdMismatch(command));
      }

      const result = await appendGameClockStartCommand({ pool, command, user: request.user! });
      await emitProjectionUpdateForAcceptedCommand(pool, realtime, result.matchId, result.status);
      return result;
    }
  );

  app.post<{ Params: { matchId: string } }>(
    "/api/v1/matches/:matchId/commands/clock/game/stop",
    { preHandler: gameClockPreHandlers },
    async (request, reply) => {
      const command = gameClockStopCommandSchema.parse(request.body);

      if (command.matchId !== request.params.matchId) {
        return reply.send(commandMatchIdMismatch(command));
      }

      const result = await appendGameClockStopCommand({ pool, command, user: request.user! });
      await emitProjectionUpdateForAcceptedCommand(pool, realtime, result.matchId, result.status);
      return result;
    }
  );

  app.post<{ Params: { matchId: string } }>(
    "/api/v1/matches/:matchId/commands/clock/game/set",
    { preHandler: gameClockPreHandlers },
    async (request, reply) => {
      const command = gameClockSetCommandSchema.parse(request.body);

      if (command.matchId !== request.params.matchId) {
        return reply.send(commandMatchIdMismatch(command));
      }

      const result = await appendGameClockSetCommand({ pool, command, user: request.user! });
      await emitProjectionUpdateForAcceptedCommand(pool, realtime, result.matchId, result.status);
      return result;
    }
  );

  app.post<{ Params: { matchId: string } }>(
    "/api/v1/matches/:matchId/commands/clock/shot/reset",
    { preHandler: shotClockPreHandlers },
    async (request, reply) => {
      const command = shotClockResetCommandSchema.parse(request.body);

      if (command.matchId !== request.params.matchId) {
        return reply.send(commandMatchIdMismatch(command));
      }

      const result = await appendShotClockResetCommand({ pool, command, user: request.user! });
      await emitProjectionUpdateForAcceptedCommand(pool, realtime, result.matchId, result.status);
      return result;
    }
  );

  app.post<{ Params: { matchId: string } }>(
    "/api/v1/matches/:matchId/commands/clock/shot/set",
    { preHandler: shotClockPreHandlers },
    async (request, reply) => {
      const command = shotClockSetCommandSchema.parse(request.body);

      if (command.matchId !== request.params.matchId) {
        return reply.send(commandMatchIdMismatch(command));
      }

      const result = await appendShotClockSetCommand({ pool, command, user: request.user! });
      await emitProjectionUpdateForAcceptedCommand(pool, realtime, result.matchId, result.status);
      return result;
    }
  );

  app.post<{ Params: { matchId: string } }>(
    "/api/v1/matches/:matchId/commands/timeout/grant",
    { preHandler: timeoutPreHandlers },
    async (request, reply) => {
      const command = timeoutGrantCommandSchema.parse(request.body);

      if (command.matchId !== request.params.matchId) {
        return reply.send(commandMatchIdMismatch(command));
      }

      const result = await appendTimeoutGrantCommand({ pool, command, user: request.user! });
      await emitProjectionUpdateForAcceptedCommand(pool, realtime, result.matchId, result.status);
      return result;
    }
  );

  app.post<{ Params: { matchId: string } }>(
    "/api/v1/matches/:matchId/commands/timeout/end",
    { preHandler: timeoutPreHandlers },
    async (request, reply) => {
      const command = timeoutEndCommandSchema.parse(request.body);

      if (command.matchId !== request.params.matchId) {
        return reply.send(commandMatchIdMismatch(command));
      }

      const result = await appendTimeoutEndCommand({ pool, command, user: request.user! });
      await emitProjectionUpdateForAcceptedCommand(pool, realtime, result.matchId, result.status);
      return result;
    }
  );

  app.post<{ Params: { matchId: string } }>(
    "/api/v1/matches/:matchId/commands/lifecycle/start-match",
    { preHandler: lifecyclePreHandlers },
    async (request, reply) => {
      const command = lifecycleCommandSchema.parse(request.body);

      if (command.matchId !== request.params.matchId) {
        return reply.send(commandMatchIdMismatch(command));
      }

      const result = await appendMatchStartedCommand({ pool, command, user: request.user! });
      await emitProjectionUpdateForAcceptedCommand(pool, realtime, result.matchId, result.status);
      return result;
    }
  );

  app.post<{ Params: { matchId: string } }>(
    "/api/v1/matches/:matchId/commands/lifecycle/end-period",
    { preHandler: lifecyclePreHandlers },
    async (request, reply) => {
      const command = lifecycleCommandSchema.parse(request.body);

      if (command.matchId !== request.params.matchId) {
        return reply.send(commandMatchIdMismatch(command));
      }

      const result = await appendPeriodEndedCommand({ pool, command, user: request.user! });
      await emitProjectionUpdateForAcceptedCommand(pool, realtime, result.matchId, result.status);
      return result;
    }
  );

  app.post<{ Params: { matchId: string } }>(
    "/api/v1/matches/:matchId/commands/lifecycle/start-next-period",
    { preHandler: lifecyclePreHandlers },
    async (request, reply) => {
      const command = lifecycleCommandSchema.parse(request.body);

      if (command.matchId !== request.params.matchId) {
        return reply.send(commandMatchIdMismatch(command));
      }

      const result = await appendPeriodStartedCommand({ pool, command, user: request.user! });
      await emitProjectionUpdateForAcceptedCommand(pool, realtime, result.matchId, result.status);
      return result;
    }
  );

  app.post<{ Params: { matchId: string } }>(
    "/api/v1/matches/:matchId/commands/lifecycle/start-overtime",
    { preHandler: lifecyclePreHandlers },
    async (request, reply) => {
      const command = lifecycleCommandSchema.parse(request.body);

      if (command.matchId !== request.params.matchId) {
        return reply.send(commandMatchIdMismatch(command));
      }

      const result = await appendOvertimeStartedCommand({ pool, command, user: request.user! });
      await emitProjectionUpdateForAcceptedCommand(pool, realtime, result.matchId, result.status);
      return result;
    }
  );

  app.post<{ Params: { matchId: string } }>(
    "/api/v1/matches/:matchId/commands/lifecycle/finish-match",
    { preHandler: lifecyclePreHandlers },
    async (request, reply) => {
      const command = lifecycleCommandSchema.parse(request.body);

      if (command.matchId !== request.params.matchId) {
        return reply.send(commandMatchIdMismatch(command));
      }

      const result = await appendMatchFinishedCommand({ pool, command, user: request.user! });
      await emitProjectionUpdateForAcceptedCommand(pool, realtime, result.matchId, result.status);
      return result;
    }
  );

  app.post<{ Params: { matchId: string } }>(
    "/api/v1/matches/:matchId/commands/corrections/request",
    {
      preHandler: [
        auth.requireAuth,
        auth.requireCsrf,
        auth.requireMatchPermission(
          "match.correction.request",
          (request) => (request.params as { matchId: string }).matchId
        )
      ]
    },
    async (request, reply) => {
      const command = correctionRequestCommandSchema.parse(request.body);

      if (command.matchId !== request.params.matchId) {
        return reply.send({
          status: "REJECTED",
          commandId: command.commandId,
          matchId: command.matchId,
          currentSeq: 0,
          appendedEvents: [],
          reasonCode: reasonCodes.MATCH_NOT_FOUND,
          message: "Path matchId does not match command envelope matchId"
        });
      }

      const result = await requestScoreCorrection({
        pool,
        command,
        user: request.user!
      });

      return reply.send(result);
    }
  );

  app.post<{ Params: { matchId: string } }>(
    "/api/v1/matches/:matchId/commands/corrections/apply-score",
    {
      preHandler: [
        auth.requireAuth,
        auth.requireCsrf,
        auth.requireMatchPermission(
          "match.correction.apply",
          (request) => (request.params as { matchId: string }).matchId
        )
      ]
    },
    async (request, reply) => {
      const command = applyScoreCorrectionCommandSchema.parse(request.body);

      if (command.matchId !== request.params.matchId) {
        return reply.send({
          status: "REJECTED",
          commandId: command.commandId,
          matchId: command.matchId,
          currentSeq: 0,
          appendedEvents: [],
          reasonCode: reasonCodes.MATCH_NOT_FOUND,
          message: "Path matchId does not match command envelope matchId"
        });
      }

      const result = await applyScoreCorrection({
        pool,
        command,
        user: request.user!
      });

      return reply.send(result);
    }
  );

  app.post<{ Params: { matchId: string } }>(
    "/api/v1/matches/:matchId/commands/corrections/reject",
    {
      preHandler: [
        auth.requireAuth,
        auth.requireCsrf,
        auth.requireMatchPermission(
          "match.correction.reject",
          (request) => (request.params as { matchId: string }).matchId
        )
      ]
    },
    async (request, reply) => {
      const command = rejectCorrectionCommandSchema.parse(request.body);

      if (command.matchId !== request.params.matchId) {
        return reply.send({
          status: "REJECTED",
          commandId: command.commandId,
          matchId: command.matchId,
          currentSeq: 0,
          appendedEvents: [],
          reasonCode: reasonCodes.MATCH_NOT_FOUND,
          message: "Path matchId does not match command envelope matchId"
        });
      }

      const result = await rejectScoreCorrection({
        pool,
        command,
        user: request.user!
      });

      return reply.send(result);
    }
  );

  app.get<{ Params: { matchId: string } }>(
    "/api/v1/matches/:matchId/corrections/eligible-events",
    {
      preHandler: [
        auth.requireAuth,
        auth.requireMatchPermission(
          "match.correction.request",
          (request) => (request.params as { matchId: string }).matchId
        )
      ]
    },
    async (request, reply) => {
      const query = eligibleCorrectionEventsQuerySchema.parse(request.query);
      const result = await listEligibleCorrectionEvents({
        pool,
        matchId: request.params.matchId,
        limit: query.limit,
        eventTypes: query.eventTypes?.split(",").map((eventType) => eventType.trim()).filter(Boolean)
      });

      if (!result) {
        return reply.status(404).send(apiError(reasonCodes.MATCH_NOT_FOUND, "Match correction events were not found"));
      }

      return result;
    }
  );

  app.post<{ Params: { matchId: string } }>(
    "/api/v1/matches/:matchId/corrections",
    {
      preHandler: [
        auth.requireAuth,
        auth.requireCsrf,
        auth.requireMatchPermission(
          "match.correction.request",
          (request) => (request.params as { matchId: string }).matchId
        )
      ]
    },
    async (request, reply) => {
      const command = alphaCorrectionCommandSchema.parse(request.body);

      if (command.matchId !== request.params.matchId) {
        return reply.send(commandMatchIdMismatch(command));
      }

      const result = await appendAlphaCorrection({ pool, command, user: request.user! });

      await emitProjectionUpdateForAcceptedCommand(pool, realtime, result.matchId, "status" in result ? result.status : "ACCEPTED");
      return reply.send(result);
    }
  );

  app.get<{ Params: { matchId: string } }>(
    "/api/v1/matches/:matchId/corrections",
    {
      preHandler: [
        auth.requireAuth,
        auth.requireMatchPermission("match.read", (request) => (request.params as { matchId: string }).matchId)
      ]
    },
    async (request) => {
      return listCorrectionsForMatch(pool, request.params.matchId);
    }
  );
}

async function emitProjectionUpdateForAcceptedCommand(
  pool: Pool,
  realtime: ProjectionRealtime,
  matchId: string,
  status: string
) {
  if (status !== "ACCEPTED") {
    return;
  }

  invalidateMatchPublicCaches(matchId, { includeTournamentLists: true, scope: pool });

  const connection = await pool.getConnection();

  try {
    const projection = await getScoreboardProjectionView(connection, matchId);
    if (projection) {
      await realtime.emitProjectionUpdated(projection);
    }
  } finally {
    connection.release();
  }
}

function commandMatchIdMismatch(command: { commandId: string; matchId: string }) {
  return {
    status: "REJECTED",
    commandId: command.commandId,
    matchId: command.matchId,
    currentSeq: 0,
    appendedEvents: [],
    reasonCode: reasonCodes.MATCH_NOT_FOUND,
    message: "Path matchId does not match command envelope matchId"
  };
}
