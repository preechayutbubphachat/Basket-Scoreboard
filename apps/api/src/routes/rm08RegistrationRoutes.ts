import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import type { Pool } from "mysql2/promise";
import { reasonCodes, registerTeamOfficialSchema } from "@basket-scoreboard/api-contracts";
import type { AuthenticatedUser } from "../auth/sessionAuth.js";
import { apiError } from "../errors/apiErrors.js";
import {
  listTeamOfficials,
  registerTeamOfficial,
  RegistrationBoundaryError
} from "../rosters/rm08RegistrationService.js";

function isAdmin(user: AuthenticatedUser | undefined) {
  return user?.role === "ADMIN" || user?.role === "SUPER_ADMIN";
}

export function registerRm08RegistrationRoutes(
  app: FastifyInstance,
  pool: Pool,
  auth: {
    requireAuth: (request: FastifyRequest, reply: FastifyReply) => Promise<unknown>;
    requireCsrf: (request: FastifyRequest, reply: FastifyReply) => Promise<unknown>;
  }
) {
  app.post<{ Params: { divisionId: string; teamId: string } }>(
    "/api/v1/divisions/:divisionId/teams/:teamId/officials",
    { preHandler: [auth.requireAuth, auth.requireCsrf] },
    async (request, reply) => {
      if (!isAdmin(request.user)) {
        return reply.status(403).send(apiError(reasonCodes.FORBIDDEN, "Admin role is required"));
      }
      const input = registerTeamOfficialSchema.parse(request.body);
      try {
        const result = await registerTeamOfficial(pool, {
          teamId: request.params.teamId,
          divisionId: request.params.divisionId,
          ...input,
          roleCode: input.roleCode ?? null
        });
        if (!result.ok) {
          return reply.status(result.statusCode).send(apiError(result.reasonCode, result.message));
        }
        return reply.status(result.statusCode).send({ ok: true, data: result });
      } catch (error) {
        if (error instanceof RegistrationBoundaryError) {
          return reply.status(error.statusCode).send(apiError(error.reasonCode, error.message));
        }
        throw error;
      }
    }
  );

  app.get<{ Params: { divisionId: string; teamId: string } }>(
    "/api/v1/divisions/:divisionId/teams/:teamId/officials",
    { preHandler: [auth.requireAuth] },
    async (request, reply) => {
      if (!isAdmin(request.user)) {
        return reply.status(403).send(apiError(reasonCodes.FORBIDDEN, "Admin role is required"));
      }
      return {
        ok: true,
        data: { officials: await listTeamOfficials(pool, request.params.teamId, request.params.divisionId) }
      };
    }
  );
}
