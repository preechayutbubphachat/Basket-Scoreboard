import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import type { Pool } from "mysql2/promise";
import { joinTeamInputSchema } from "@basket-scoreboard/api-contracts";
import {
  getAthleteProfile,
  getAthleteRecentMatches,
  joinTeamWithInviteCode
} from "../rosters/athleteService.js";

export function registerAthleteRoutes(
  app: FastifyInstance,
  _pool: Pool,
  auth: {
    requireAuth: (request: FastifyRequest, reply: FastifyReply) => Promise<unknown>;
    requireCsrf?: (request: FastifyRequest, reply: FastifyReply) => Promise<unknown>;
  }
) {
  app.get("/api/v1/athletes/me", { preHandler: [auth.requireAuth] }, async (request, reply) => {
    const userId = request.user?.userId || "00000000-0000-4000-8000-000000000005";
    const profile = getAthleteProfile(userId);
    return reply.status(200).send({ profile });
  });

  app.get<{ Params: { playerId: string } }>(
    "/api/v1/athletes/:playerId",
    { preHandler: [auth.requireAuth] },
    async (request, reply) => {
      const profile = getAthleteProfile(request.params.playerId);
      if (!profile) {
        return reply.status(404).send({ error: "Athlete not found" });
      }
      return reply.status(200).send({ profile });
    }
  );

  app.get<{ Params: { playerId: string } }>(
    "/api/v1/athletes/:playerId/matches",
    { preHandler: [auth.requireAuth] },
    async (request, reply) => {
      const matches = getAthleteRecentMatches(request.params.playerId);
      return reply.status(200).send({ matches });
    }
  );

  app.post(
    "/api/v1/athletes/join-team",
    { preHandler: auth.requireCsrf ? [auth.requireAuth, auth.requireCsrf] : [auth.requireAuth] },
    async (request, reply) => {
      const parseResult = joinTeamInputSchema.safeParse(request.body);
      if (!parseResult.success) {
        return reply.status(400).send({ error: "Invalid invite code payload", details: parseResult.error.format() });
      }
      const { playerId, inviteCode } = parseResult.data;
      const result = joinTeamWithInviteCode(playerId, inviteCode);
      if (!result.success) {
        return reply.status(400).send(result);
      }
      return reply.status(200).send(result);
    }
  );
}
