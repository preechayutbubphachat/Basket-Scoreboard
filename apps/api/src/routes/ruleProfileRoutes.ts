import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import type { Pool } from "mysql2/promise";
import {
  createRuleProfileSchema,
  reasonCodes,
  type AuthenticatedUser
} from "@basket-scoreboard/api-contracts";
import { apiError } from "../errors/apiErrors.js";
import { createRuleProfileVersion, listRuleProfiles } from "../rules/ruleProfileService.js";

type AuthMiddleware = {
  requireAuth: (request: FastifyRequest, reply: FastifyReply) => Promise<unknown>;
  requireCsrf: (request: FastifyRequest, reply: FastifyReply) => Promise<unknown>;
};

export function registerRuleProfileRoutes(
  app: FastifyInstance,
  pool: Pool,
  auth: AuthMiddleware
) {
  function requireAdmin(request: FastifyRequest, reply: FastifyReply) {
    const user = request.user as AuthenticatedUser | undefined;
    if (!user || (user.role !== "ADMIN" && user.role !== "SUPER_ADMIN")) {
      void reply.status(403).send(apiError(reasonCodes.FORBIDDEN, "Admin role is required"));
      return false;
    }
    return true;
  }

  app.get(
    "/api/v1/admin/rule-profiles",
    { preHandler: [auth.requireAuth] },
    async (request, reply) => {
      if (!requireAdmin(request, reply)) return;
      const profiles = await listRuleProfiles(pool);
      return { ok: true, data: { profiles } };
    }
  );

  app.post(
    "/api/v1/admin/rule-profiles",
    { preHandler: [auth.requireAuth, auth.requireCsrf] },
    async (request, reply) => {
      if (!requireAdmin(request, reply)) return;
      const parsed = createRuleProfileSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply
          .status(400)
          .send(apiError(reasonCodes.VALIDATION_ERROR, "Invalid rule profile payload", parsed.error.flatten()));
      }
      const result = await createRuleProfileVersion(
        pool,
        parsed.data,
        request.user as AuthenticatedUser
      );
      if (!result.ok) {
        return reply
          .status(result.statusCode)
          .send(apiError(reasonCodes.DB_CONSTRAINT_ERROR, result.message));
      }
      return reply.status(201).send({ ok: true, data: { profile: result.profile } });
    }
  );
}
