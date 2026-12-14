import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import type { Pool } from "mysql2/promise";
import {
  globalAuditLogQuerySchema,
  reasonCodes,
  type AuthenticatedUser
} from "@basket-scoreboard/api-contracts";
import { apiError } from "../errors/apiErrors.js";
import {
  formatGlobalAuditLogsCsv,
  searchGlobalAuditLogs
} from "../audit/globalAuditLogService.js";

type AuthMiddleware = {
  requireAuth: (request: FastifyRequest, reply: FastifyReply) => Promise<unknown>;
};

export function registerAdminAuditLogRoutes(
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
    "/api/v1/admin/audit-logs",
    { preHandler: [auth.requireAuth] },
    async (request, reply) => {
      if (!requireAdmin(request, reply)) return;
      const parsed = globalAuditLogQuerySchema.safeParse(request.query);
      if (!parsed.success) {
        return reply
          .status(400)
          .send(apiError(reasonCodes.VALIDATION_ERROR, "Invalid audit log query", parsed.error.flatten()));
      }
      const data = await searchGlobalAuditLogs(pool, parsed.data);
      return { ok: true, data };
    }
  );

  app.get(
    "/api/v1/admin/audit-logs/export.csv",
    { preHandler: [auth.requireAuth] },
    async (request, reply) => {
      if (!requireAdmin(request, reply)) return;
      const parsed = globalAuditLogQuerySchema.safeParse(request.query);
      if (!parsed.success) {
        return reply
          .status(400)
          .send(apiError(reasonCodes.VALIDATION_ERROR, "Invalid audit export query", parsed.error.flatten()));
      }
      const data = await searchGlobalAuditLogs(pool, { ...parsed.data, limit: 200, offset: 0 });
      const csv = formatGlobalAuditLogsCsv(data.rows);
      return reply
        .header("content-type", "text/csv; charset=utf-8")
        .header("content-disposition", 'attachment; filename="global-audit-logs.csv"')
        .send(csv);
    }
  );
}
