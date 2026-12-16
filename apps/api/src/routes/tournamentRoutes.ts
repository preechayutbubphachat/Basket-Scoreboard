import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import type { Pool } from "mysql2/promise";
import {
  cancelMatchSchema,
  createCourtSchema,
  teamDisplayProfileSchema,
  createTeamSchema,
  createTournamentMatchSchema,
  createTournamentSchema,
  postponeMatchSchema,
  publicScheduleQuerySchema,
  tournamentDisplayThemeSchema,
  createVenueSchema,
  reasonCodes,
  updateCourtSchema,
  updateMatchScheduleSchema,
  updateTournamentStatusSchema,
  type ReasonCode
} from "@basket-scoreboard/api-contracts";
import type { AuthenticatedUser } from "../auth/sessionAuth.js";
import { apiError } from "../errors/apiErrors.js";
import { canAccessOperatorMatches } from "../operator/operatorMatchService.js";
import {
  getTournamentLiveDashboard,
  getTournamentSchedule,
  listTournamentSummaries
} from "../tournaments/tournamentScheduleService.js";
import { getTournamentStandings } from "../tournaments/tournamentStandingsService.js";
import { getSwrCached, invalidateSwrPrefix, invalidateTournamentPublicCaches } from "../lib/swrCache.js";
import {
  cancelScheduledTournamentMatch,
  createScheduledTournamentMatch,
  createTournamentSetup,
  createTournamentSetupTeam,
  listTournamentSetupTeams,
  postponeScheduledTournamentMatch,
  updateScheduledTournamentMatch
} from "../tournaments/tournamentSetupService.js";
import {
  createCourtSetup,
  createVenueSetup,
  listVenuesWithCourts,
  updateCourtSetup
} from "../tournaments/venueCourtService.js";
import { getCourtOperationsOverview } from "../tournaments/courtOperationsService.js";
import {
  getAdminTournamentDashboardOverview,
  updateTournamentStatusGuarded
} from "../tournaments/adminTournamentDashboardService.js";
import {
  getTeamDisplayProfile,
  getTournamentDisplayTheme,
  saveTeamDisplayProfile,
  saveTournamentDisplayTheme
} from "../displayThemes/displayThemeService.js";

export function registerTournamentRoutes(
  app: FastifyInstance,
  pool: Pool,
  auth: {
    requireAuth: (request: FastifyRequest, reply: FastifyReply) => Promise<unknown>;
    requireCsrf: (request: FastifyRequest, reply: FastifyReply) => Promise<unknown>;
  }
) {
  function requireAdmin(request: FastifyRequest, reply: FastifyReply) {
    const user = request.user as AuthenticatedUser;
    if (user.role !== "ADMIN" && user.role !== "SUPER_ADMIN") {
      void reply.status(403).send(apiError(reasonCodes.FORBIDDEN, "Admin role is required"));
      return false;
    }
    return true;
  }

  app.get(
    "/api/v1/admin/tournaments/overview",
    {
      preHandler: [auth.requireAuth]
    },
    async (request, reply) => {
      if (!requireAdmin(request, reply)) {
        return;
      }

      return {
        ok: true,
        data: await getAdminTournamentDashboardOverview(pool)
      };
    }
  );

  app.patch<{ Params: { tournamentId: string } }>(
    "/api/v1/admin/tournaments/:tournamentId/status",
    {
      preHandler: [auth.requireAuth, auth.requireCsrf]
    },
    async (request, reply) => {
      if (!requireAdmin(request, reply)) {
        return;
      }

      const parsed = updateTournamentStatusSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply
          .status(400)
          .send(apiError(reasonCodes.VALIDATION_ERROR, "Valid status and reason (min 3 chars) are required"));
      }

      const result = await updateTournamentStatusGuarded(
        pool,
        request.params.tournamentId,
        parsed.data,
        request.user as AuthenticatedUser
      );

      if (!result.ok) {
        return reply
          .status(result.statusCode)
          .send(apiError(reasonCodes.VALIDATION_ERROR, result.message));
      }

      return {
        ok: true,
        data: result.tournament
      };
    }
  );

  app.get(
    "/api/v1/tournaments",
    {
      preHandler: [auth.requireAuth]
    },
    async (request, reply) => {
      if (!requireAdmin(request, reply)) {
        return;
      }

      return {
        ok: true,
        data: {
          tournaments: await listTournamentSummaries(pool)
        }
      };
    }
  );

  app.post(
    "/api/v1/tournaments",
    {
      preHandler: [auth.requireAuth, auth.requireCsrf]
    },
    async (request, reply) => {
      if (!requireAdmin(request, reply)) {
        return;
      }

      const input = createTournamentSchema.parse(request.body);
      const tournament = await createTournamentSetup(pool, input);
      return reply.status(201).send({
        ok: true,
        data: { tournament }
      });
    }
  );

  app.get(
    "/api/v1/teams",
    {
      preHandler: [auth.requireAuth]
    },
    async (request, reply) => {
      if (!requireAdmin(request, reply)) {
        return;
      }

      return {
        ok: true,
        data: {
          teams: await listTournamentSetupTeams(pool)
        }
      };
    }
  );

  app.post(
    "/api/v1/teams",
    {
      preHandler: [auth.requireAuth, auth.requireCsrf]
    },
    async (request, reply) => {
      if (!requireAdmin(request, reply)) {
        return;
      }

      const input = createTeamSchema.parse(request.body);
      const team = await createTournamentSetupTeam(pool, input);
      return reply.status(201).send({
        ok: true,
        data: { team }
      });
    }
  );

  app.get(
    "/api/v1/venues",
    {
      preHandler: [auth.requireAuth]
    },
    async (request, reply) => {
      if (!requireAdmin(request, reply)) {
        return;
      }

      return {
        ok: true,
        data: {
          venues: await listVenuesWithCourts(pool)
        }
      };
    }
  );

  app.post(
    "/api/v1/venues",
    {
      preHandler: [auth.requireAuth, auth.requireCsrf]
    },
    async (request, reply) => {
      if (!requireAdmin(request, reply)) {
        return;
      }

      const input = createVenueSchema.parse(request.body);
      const result = await createVenueSetup(pool, input);
      if (!result.ok) {
        return reply.status(result.statusCode).send(apiError(result.reasonCode, result.message));
      }

      return reply.status(result.statusCode).send({
        ok: true,
        data: { venue: result.value }
      });
    }
  );

  app.post<{ Params: { venueId: string } }>(
    "/api/v1/venues/:venueId/courts",
    {
      preHandler: [auth.requireAuth, auth.requireCsrf]
    },
    async (request, reply) => {
      if (!requireAdmin(request, reply)) {
        return;
      }

      const input = createCourtSchema.parse(request.body);
      const result = await createCourtSetup(pool, request.params.venueId, input);
      if (!result.ok) {
        return reply.status(result.statusCode).send(apiError(result.reasonCode, result.message));
      }

      return reply.status(result.statusCode).send({
        ok: true,
        data: { court: result.value }
      });
    }
  );

  app.get<{ Querystring: { tournamentId?: string } }>(
    "/api/v1/admin/courts/operations",
    {
      preHandler: [auth.requireAuth]
    },
    async (request, reply) => {
      if (!requireAdmin(request, reply)) {
        return;
      }

      const overview = await getCourtOperationsOverview(pool, {
        tournamentId: request.query.tournamentId ?? null
      });
      return {
        ok: true,
        data: overview
      };
    }
  );

  app.patch<{ Params: { courtId: string } }>(
    "/api/v1/courts/:courtId",
    {
      preHandler: [auth.requireAuth, auth.requireCsrf]
    },
    async (request, reply) => {
      if (!requireAdmin(request, reply)) {
        return;
      }

      const input = updateCourtSchema.parse(request.body);
      const result = await updateCourtSetup(
        pool,
        request.params.courtId,
        input,
        request.user as AuthenticatedUser
      );
      if (!result.ok) {
        return reply.status(result.statusCode).send(apiError(result.reasonCode, result.message));
      }

      return reply.status(result.statusCode).send({
        ok: true,
        data: { court: result.value }
      });
    }
  );

  app.post<{ Params: { tournamentId: string } }>(
    "/api/v1/tournaments/:tournamentId/matches",
    {
      preHandler: [auth.requireAuth, auth.requireCsrf]
    },
    async (request, reply) => {
      if (!requireAdmin(request, reply)) {
        return;
      }

      const input = createTournamentMatchSchema.parse(request.body);
      const result = await createScheduledTournamentMatch(
        pool,
        request.params.tournamentId,
        input,
        request.user as AuthenticatedUser
      );
      if (!result.ok) {
        return reply
          .status(result.statusCode)
          .send(apiError(result.reasonCode as ReasonCode, result.message));
      }

      return reply.status(result.statusCode).send({
        ok: true,
        data: result.value
      });
    }
  );

  app.patch<{ Params: { matchId: string } }>(
    "/api/v1/matches/:matchId/schedule",
    {
      preHandler: [auth.requireAuth, auth.requireCsrf]
    },
    async (request, reply) => {
      if (!requireAdmin(request, reply)) {
        return;
      }

      const input = updateMatchScheduleSchema.parse(request.body);
      const result = await updateScheduledTournamentMatch(
        pool,
        request.params.matchId,
        input,
        request.user as AuthenticatedUser
      );
      if (!result.ok) {
        return reply
          .status(result.statusCode)
          .send(apiError(result.reasonCode as ReasonCode, result.message));
      }

      return reply.status(result.statusCode).send({
        ok: true,
        data: result.value
      });
    }
  );

  app.post<{ Params: { matchId: string } }>(
    "/api/v1/matches/:matchId/postpone",
    {
      preHandler: [auth.requireAuth, auth.requireCsrf]
    },
    async (request, reply) => {
      if (!requireAdmin(request, reply)) {
        return;
      }

      const input = postponeMatchSchema.parse(request.body);
      const result = await postponeScheduledTournamentMatch(
        pool,
        request.params.matchId,
        input,
        request.user as AuthenticatedUser
      );
      if (!result.ok) {
        return reply
          .status(result.statusCode)
          .send(apiError(result.reasonCode as ReasonCode, result.message));
      }

      return reply.status(result.statusCode).send({
        ok: true,
        data: result.value
      });
    }
  );

  app.post<{ Params: { matchId: string } }>(
    "/api/v1/matches/:matchId/cancel",
    {
      preHandler: [auth.requireAuth, auth.requireCsrf]
    },
    async (request, reply) => {
      if (!requireAdmin(request, reply)) {
        return;
      }

      const input = cancelMatchSchema.parse(request.body);
      const result = await cancelScheduledTournamentMatch(
        pool,
        request.params.matchId,
        input,
        request.user as AuthenticatedUser
      );
      if (!result.ok) {
        return reply
          .status(result.statusCode)
          .send(apiError(result.reasonCode as ReasonCode, result.message));
      }

      return reply.status(result.statusCode).send({
        ok: true,
        data: result.value
      });
    }
  );

  app.get<{ Params: { tournamentId: string } }>(
    "/api/v1/tournaments/:tournamentId/display-theme",
    {
      preHandler: [auth.requireAuth]
    },
    async (request, reply) => {
      if (!requireAdmin(request, reply)) {
        return;
      }

      const result = await getTournamentDisplayTheme(pool, request.params.tournamentId);
      if (!result.ok) {
        return reply.status(result.statusCode).send(apiError(result.reasonCode, result.message));
      }

      return {
        ok: true,
        data: { theme: result.value }
      };
    }
  );

  app.put<{ Params: { tournamentId: string } }>(
    "/api/v1/tournaments/:tournamentId/display-theme",
    {
      preHandler: [auth.requireAuth, auth.requireCsrf]
    },
    async (request, reply) => {
      if (!requireAdmin(request, reply)) {
        return;
      }

      const input = tournamentDisplayThemeSchema.parse(request.body);
      const result = await saveTournamentDisplayTheme(pool, request.params.tournamentId, input, request.user!.userId);
      if (!result.ok) {
        return reply.status(result.statusCode).send(apiError(result.reasonCode, result.message));
      }

      invalidateTournamentPublicCaches(request.params.tournamentId, pool);
      invalidateSwrPrefix("public:display:", pool);
      return {
        ok: true,
        data: { theme: result.value }
      };
    }
  );

  app.get<{ Params: { teamId: string } }>(
    "/api/v1/teams/:teamId/display-profile",
    {
      preHandler: [auth.requireAuth]
    },
    async (request, reply) => {
      if (!requireAdmin(request, reply)) {
        return;
      }

      const result = await getTeamDisplayProfile(pool, request.params.teamId);
      if (!result.ok) {
        return reply.status(result.statusCode).send(apiError(result.reasonCode, result.message));
      }

      return {
        ok: true,
        data: { profile: result.value }
      };
    }
  );

  app.put<{ Params: { teamId: string } }>(
    "/api/v1/teams/:teamId/display-profile",
    {
      preHandler: [auth.requireAuth, auth.requireCsrf]
    },
    async (request, reply) => {
      if (!requireAdmin(request, reply)) {
        return;
      }

      const input = teamDisplayProfileSchema.parse(request.body);
      const result = await saveTeamDisplayProfile(pool, request.params.teamId, input, request.user!.userId);
      if (!result.ok) {
        return reply.status(result.statusCode).send(apiError(result.reasonCode, result.message));
      }

      invalidateTournamentPublicCaches(undefined, pool);
      invalidateSwrPrefix("public:display:", pool);
      return {
        ok: true,
        data: { profile: result.value }
      };
    }
  );

  app.get<{ Params: { tournamentId: string } }>(
    "/api/v1/tournaments/:tournamentId/schedule",
    {
      preHandler: [auth.requireAuth]
    },
    async (request, reply) => {
      if (!requireAdmin(request, reply)) {
        return;
      }

      const schedule = await getTournamentSchedule(pool, request.params.tournamentId);
      if (!schedule) {
        return reply.status(404).send(apiError(reasonCodes.MATCH_NOT_FOUND, "Tournament schedule was not found"));
      }

      return {
        ok: true,
        data: schedule
      };
    }
  );

  app.get<{ Params: { tournamentId: string } }>(
    "/api/v1/tournaments/:tournamentId/live-dashboard",
    {
      preHandler: [auth.requireAuth]
    },
    async (request, reply) => {
      const user = request.user as AuthenticatedUser;
      if (!canAccessOperatorMatches(user)) {
        return reply.status(403).send(apiError(reasonCodes.FORBIDDEN, "Operator access is required"));
      }

      if (user.role !== "ADMIN" && user.role !== "SUPER_ADMIN" && user.assignedMatchIds.length === 0) {
        return reply.status(403).send(apiError(reasonCodes.FORBIDDEN, "Active match assignment is required"));
      }

      if (user.role !== "ADMIN" && user.role !== "SUPER_ADMIN") {
        const schedule = await getTournamentSchedule(pool, request.params.tournamentId);
        const hasTournamentAssignment = schedule?.matches.some((match) => user.assignedMatchIds.includes(match.matchId)) ?? false;
        if (!hasTournamentAssignment) {
          return reply.status(403).send(apiError(reasonCodes.FORBIDDEN, "Tournament match assignment is required"));
        }
      }

      const dashboard = await getTournamentLiveDashboard(pool, request.params.tournamentId);
      if (!dashboard) {
        return reply.status(404).send(apiError(reasonCodes.MATCH_NOT_FOUND, "Tournament live dashboard was not found"));
      }

      return {
        ok: true,
        data: dashboard
      };
    }
  );

  app.get<{ Params: { tournamentId: string } }>(
    "/api/v1/tournaments/:tournamentId/standings",
    {
      preHandler: [auth.requireAuth]
    },
    async (request, reply) => {
      if (!requireAdmin(request, reply)) {
        return;
      }

      const standings = await getTournamentStandings(pool, request.params.tournamentId);
      if (!standings) {
        return reply.status(404).send(apiError(reasonCodes.MATCH_NOT_FOUND, "Tournament standings were not found"));
      }

      return {
        ok: true,
        data: standings
      };
    }
  );

  app.addHook("onResponse", async (request, reply) => {
    if (reply.statusCode >= 400) return;
    if (request.method === "GET" || request.method === "HEAD" || request.method === "OPTIONS") return;
    const url = request.url;
    if (
      url.startsWith("/api/v1/tournaments") ||
      url.startsWith("/api/v1/courts") ||
      url.startsWith("/api/v1/venues") ||
      url.startsWith("/api/v1/teams")
    ) {
      const tournamentId = (request.params as { tournamentId?: string } | undefined)?.tournamentId;
      invalidateTournamentPublicCaches(tournamentId, pool);
    }
  });

  app.get("/api/v1/public/tournaments", async (_request, reply) => {
    const tournaments = await getSwrCached(
      "public:tournaments",
      () => listTournamentSummaries(pool, { publicOnly: true }),
      { ttlMs: 15_000, staleMaxMs: 60_000, scope: pool }
    );
    reply.header("Cache-Control", "public, max-age=15, stale-while-revalidate=60");
    return {
      ok: true,
      data: {
        tournaments
      }
    };
  });

  app.get<{
    Params: { tournamentId: string };
    Querystring: { status?: string; court?: string; q?: string; limit?: string };
  }>(
    "/api/v1/public/tournaments/:tournamentId/schedule",
    async (request, reply) => {
      const parsedQuery = publicScheduleQuerySchema.safeParse(request.query ?? {});
      if (!parsedQuery.success) {
        return reply
          .status(400)
          .send(apiError(reasonCodes.VALIDATION_ERROR, "Invalid public schedule filter parameters"));
      }

      const { tournamentId } = request.params;
      const f = parsedQuery.data;
      const cacheKey = `public:schedule:${tournamentId}:s=${f.status ?? ""}:c=${f.court ?? ""}:q=${f.q ?? ""}:l=${f.limit ?? ""}`;
      const schedule = await getSwrCached(
        cacheKey,
        async () => {
          const loaded = await getTournamentSchedule(pool, tournamentId, {
            publicOnly: true,
            filters: f
          });
          return loaded ?? undefined;
        },
        { ttlMs: 15_000, staleMaxMs: 60_000, scope: pool }
      );
      if (!schedule) {
        return reply.status(404).send(apiError(reasonCodes.MATCH_NOT_FOUND, "Public tournament schedule was not found"));
      }

      reply.header("Cache-Control", "public, max-age=15, stale-while-revalidate=60");
      return {
        ok: true,
        data: schedule
      };
    }
  );

  app.get<{ Params: { tournamentId: string } }>(
    "/api/v1/public/tournaments/:tournamentId/standings",
    async (request, reply) => {
      const { tournamentId } = request.params;
      const standings = await getSwrCached(
        `public:standings:${tournamentId}`,
        async () => {
          const loaded = await getTournamentStandings(pool, tournamentId, { publicOnly: true });
          return loaded ?? undefined;
        },
        { ttlMs: 15_000, staleMaxMs: 60_000, scope: pool }
      );
      if (!standings) {
        return reply.status(404).send(apiError(reasonCodes.MATCH_NOT_FOUND, "Public tournament standings were not found"));
      }

      reply.header("Cache-Control", "public, max-age=15, stale-while-revalidate=60");
      return {
        ok: true,
        data: standings
      };
    }
  );
}
