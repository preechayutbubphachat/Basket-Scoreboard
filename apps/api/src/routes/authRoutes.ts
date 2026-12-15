import { randomUUID } from "node:crypto";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import type { Pool, RowDataPacket } from "mysql2/promise";
import { z } from "zod";
import {
  createPermissionRequestSchema,
  reasonCodes,
  reviewPermissionRequestSchema
} from "@basket-scoreboard/api-contracts";
import { apiError } from "../errors/apiErrors.js";
import {
  createPermissionRequest,
  listPermissionRequests,
  reviewPermissionRequest
} from "../auth/permissionRequestService.js";
import {
  clearSessionCookie,
  loginWithPassword,
  rotateCsrfToken,
  revokeCurrentSession,
  serializeUser,
  type AuthenticatedUser
} from "../auth/sessionAuth.js";

const loginSchema = z.object({
  email: z.string().email().max(255),
  password: z.string().min(1).max(500)
});

const updateUserRoleSchema = z
  .object({
    role: z.enum(["SUPER_ADMIN", "ADMIN", "OPERATOR", "COACH", "ATHLETE"]),
    reason: z.string().trim().max(500).optional()
  })
  .strict();

export function registerAuthRoutes(
  app: FastifyInstance,
  pool: Pool,
  auth: {
    requireAuth: (request: FastifyRequest, reply: FastifyReply) => Promise<unknown>;
    requireCsrf: (request: FastifyRequest, reply: FastifyReply) => Promise<unknown>;
  }
) {
  app.post(
    "/api/v1/auth/login",
    {
      config: {
        authRequired: false,
        csrfRequired: false,
        publicRoute: true
      },
      preHandler: []
    },
    async (request, reply) => {
      const input = loginSchema.parse(request.body);
      const result = await loginWithPassword(pool, input);

      if (!result.ok) {
        const message =
          result.error === reasonCodes.USER_INACTIVE ? "User is inactive" : "Invalid credentials";
        return reply.status(result.status).send(apiError(result.error, message));
      }

      return reply
        .header("set-cookie", result.cookie)
        .send({
          ok: true,
          data: {
            user: serializeUser(result.user),
            csrfToken: result.csrfToken
          }
        });
    }
  );

  app.get(
    "/api/v1/auth/me",
    {
      preHandler: [auth.requireAuth]
    },
    async (request) => {
      return {
        ok: true,
        data: {
          user: serializeUser(request.user as AuthenticatedUser)
        }
      };
    }
  );

  app.get(
    "/api/v1/auth/session",
    {
      preHandler: [auth.requireAuth]
    },
    async (request) => {
      const user = request.user as AuthenticatedUser;
      return {
        ok: true,
        data: {
          authenticated: true,
          sessionId: user.sessionId ?? null,
          user: serializeUser(user)
        }
      };
    }
  );

  app.get(
    "/api/v1/auth/users",
    {
      preHandler: [auth.requireAuth]
    },
    async (request, reply) => {
      const actor = request.user as AuthenticatedUser;
      if (actor.role !== "ADMIN" && actor.role !== "SUPER_ADMIN") {
        return reply.status(403).send(apiError(reasonCodes.FORBIDDEN, "Admin role is required"));
      }
      const [rows] = await pool.query<RowDataPacket[]>(
        "SELECT user_id, email, display_name, role, status, created_at FROM users ORDER BY created_at DESC"
      );
      const users = rows.map((row) => ({
        userId: String(row.user_id),
        email: row.email ? String(row.email) : null,
        displayName: String(row.display_name ?? ""),
        role: String(row.role),
        status: String(row.status),
        createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at ?? "")
      }));
      return {
        ok: true,
        data: { users }
      };
    }
  );

  app.patch<{ Params: { userId: string } }>(
    "/api/v1/auth/users/:userId/role",
    {
      preHandler: [auth.requireAuth, auth.requireCsrf]
    },
    async (request, reply) => {
      const actor = request.user as AuthenticatedUser;
      if (actor.role !== "ADMIN" && actor.role !== "SUPER_ADMIN") {
        return reply.status(403).send(apiError(reasonCodes.FORBIDDEN, "Admin role is required"));
      }
      const parsed = updateUserRoleSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send(apiError(reasonCodes.VALIDATION_ERROR, "Invalid user role"));
      }
      const nextRole = parsed.data.role;
      if (nextRole === "SUPER_ADMIN" && actor.role !== "SUPER_ADMIN") {
        return reply
          .status(403)
          .send(apiError(reasonCodes.FORBIDDEN, "Only Super Admin can grant SUPER_ADMIN role"));
      }
      const [rows] = await pool.query<RowDataPacket[]>(
        "SELECT user_id, email, display_name, role, status FROM users WHERE user_id = ? LIMIT 1",
        [request.params.userId]
      );
      const target = rows[0];
      if (!target) {
        return reply.status(404).send(apiError(reasonCodes.VALIDATION_ERROR, "User not found"));
      }
      const previousRole = String(target.role);
      if (previousRole === "SUPER_ADMIN" && actor.role !== "SUPER_ADMIN") {
        return reply
          .status(403)
          .send(apiError(reasonCodes.FORBIDDEN, "Only Super Admin can modify a SUPER_ADMIN account"));
      }

      await pool.query("UPDATE users SET role = ? WHERE user_id = ?", [nextRole, request.params.userId]);

      try {
        await pool.query(
          `INSERT INTO audit_logs (
            audit_id, entity_type, entity_id, action, actor_user_id, actor_role, device_id,
            old_value, new_value, reason, correlation_id
          ) VALUES (?, 'USER', ?, 'USER_ROLE_UPDATED', ?, ?, ?, ?, ?, ?, ?)`,
          [
            randomUUID(),
            request.params.userId,
            actor.userId,
            actor.role,
            actor.deviceId ?? "api",
            JSON.stringify({ role: previousRole }),
            JSON.stringify({ role: nextRole }),
            parsed.data.reason ?? null,
            randomUUID()
          ]
        );
      } catch (auditErr) {
        request.log.warn({ err: auditErr, userId: request.params.userId }, "Failed to append role change audit log");
      }

      return {
        ok: true,
        data: {
          user: {
            userId: String(target.user_id),
            email: target.email ? String(target.email) : null,
            displayName: String(target.display_name ?? ""),
            role: nextRole,
            status: String(target.status)
          }
        }
      };
    }
  );

  app.get(
    "/api/v1/auth/csrf",
    {
      preHandler: [auth.requireAuth]
    },
    async (request, reply) => {
      const user = request.user as AuthenticatedUser;

      if (!user.sessionId) {
        return reply.status(403).send(apiError(reasonCodes.CSRF_REQUIRED, "CSRF token is required"));
      }
      const csrfToken = await rotateCsrfToken(pool, user);

      return {
        ok: true,
        data: {
          csrfToken
        }
      };
    }
  );

  app.post(
    "/api/v1/auth/logout",
    {
      preHandler: [auth.requireAuth, auth.requireCsrf]
    },
    async (request, reply) => {
      await revokeCurrentSession(pool, request.user as AuthenticatedUser);

      return reply.header("set-cookie", clearSessionCookie()).send({
        ok: true,
        data: {
          loggedOut: true
        }
      });
    }
  );

  app.post(
    "/api/v1/auth/permission-requests",
    {
      preHandler: [auth.requireAuth, auth.requireCsrf]
    },
    async (request, reply) => {
      const user = request.user as AuthenticatedUser;
      const parsedBody = createPermissionRequestSchema.parse(request.body);
      const created = await createPermissionRequest({
        requesterUserId: user.userId,
        requesterName: user.displayName || user.email || "Unknown User",
        requesterEmail: user.email ?? null,
        moduleCode: parsedBody.moduleCode,
        reason: parsedBody.reason,
        durationHours: parsedBody.durationHours
      });
      return reply.status(201).send({
        ok: true,
        data: {
          permissionRequest: created
        }
      });
    }
  );

  app.get(
    "/api/v1/auth/permission-requests",
    {
      preHandler: [auth.requireAuth]
    },
    async (request) => {
      const user = request.user as AuthenticatedUser;
      const query = (request.query ?? {}) as { status?: string; moduleCode?: string };
      const filter: { status?: string; moduleCode?: string; requesterUserId?: string } = {};
      if (query.status) {
        filter.status = query.status;
      }
      if (query.moduleCode) {
        filter.moduleCode = query.moduleCode;
      }
      if (user.role !== "SUPER_ADMIN") {
        filter.requesterUserId = user.userId;
      }
      const list = await listPermissionRequests(filter);
      return {
        ok: true,
        data: {
          permissionRequests: list
        }
      };
    }
  );

  app.post(
    "/api/v1/auth/permission-requests/:id/review",
    {
      preHandler: [auth.requireAuth, auth.requireCsrf]
    },
    async (request, reply) => {
      const user = request.user as AuthenticatedUser;
      if (user.role !== "SUPER_ADMIN") {
        return reply
          .status(403)
          .send(apiError(reasonCodes.FORBIDDEN, "Only Super Admin can review permission requests"));
      }
      const params = request.params as { id: string };
      const parsedBody = reviewPermissionRequestSchema.parse(request.body);
      try {
        const reviewed = await reviewPermissionRequest({
          requestId: params.id,
          reviewerUser: user,
          status: parsedBody.status,
          durationHours: parsedBody.durationHours,
          note: parsedBody.note
        });
        return {
          ok: true,
          data: {
            permissionRequest: reviewed
          }
        };
      } catch (err) {
        return reply
          .status(400)
          .send(
            apiError(
              reasonCodes.VALIDATION_ERROR,
              (err as Error).message || "Failed to review permission request"
            )
          );
      }
    }
  );
}
