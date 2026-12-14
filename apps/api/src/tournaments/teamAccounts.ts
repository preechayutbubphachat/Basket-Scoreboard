import { randomUUID } from "node:crypto";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import type { Pool, RowDataPacket } from "mysql2/promise";
import { z } from "zod";
import { reasonCodes, type AuthenticatedUser } from "@basket-scoreboard/api-contracts";
import { hashPassword } from "../auth/passwords.js";
import { apiError } from "../errors/apiErrors.js";
import { profileImageSchema } from "../auth/userDashboard.js";
import { getPersonalStatsForUser } from "../auth/personalStatsService.js";

export const createTeamAccountSchema = z
  .object({
    displayName: z.string().trim().min(1).max(160),
    email: z
      .string()
      .trim()
      .email()
      .max(255)
      .transform((value) => value.toLowerCase())
      .optional(),
    username: z
      .string()
      .trim()
      .regex(/^[A-Za-z]+$/)
      .max(64)
      .transform((value) => value.toLowerCase())
      .optional(),
    password: z.string().min(1),
    role: z.enum(["COACH", "ATHLETE"])
  })
  .strict()
  .refine((input) => Boolean(input.email || input.username), "Username or email is required");

export const adminProfileSchema = z
  .object({
    displayName: z.string().trim().min(1).max(160),
    profileImage: profileImageSchema.nullable()
  })
  .strict();

export const adminCredentialsSchema = z
  .object({
    username: z
      .string()
      .trim()
      .regex(/^[A-Za-z0-9_.-]+$/)
      .max(64)
      .transform((value) => value.toLowerCase())
      .nullable()
      .optional(),
    email: z
      .string()
      .trim()
      .email()
      .max(255)
      .transform((value) => value.toLowerCase())
      .nullable()
      .optional(),
    newPassword: z.string().min(1).max(200).optional(),
    status: z.enum(["ACTIVE", "DISABLED"]).optional(),
    roles: z
      .array(z.enum(["VIEWER", "ATHLETE", "COACH", "REFEREE", "SCORER", "ADMIN", "SUPER_ADMIN"]))
      .min(1)
      .optional()
  })
  .strict();

type AuthMiddleware = {
  requireAuth: (request: FastifyRequest, reply: FastifyReply) => Promise<unknown>;
  requireCsrf: (request: FastifyRequest, reply: FastifyReply) => Promise<unknown>;
};

type MySqlError = { code?: string };

export function registerTeamAccountRoutes(
  app: FastifyInstance,
  pool: Pool,
  auth: AuthMiddleware
) {
  function permitted(request: FastifyRequest, reply: FastifyReply): boolean {
    const user = request.user as AuthenticatedUser | undefined;
    if (
      user &&
      [user.role, ...(user.roles ?? [])].some((role) => role === "ADMIN" || role === "SUPER_ADMIN")
    ) {
      return true;
    }
    void reply.status(403).send(apiError(reasonCodes.FORBIDDEN, "Admin role is required"));
    return false;
  }

  app.get(
    "/api/v1/team-accounts",
    { preHandler: [auth.requireAuth] },
    async (request, reply) => {
      if (!permitted(request, reply)) return;
      const [users] = await pool.query<RowDataPacket[]>(
        `SELECT u.user_id AS userId, u.display_name AS displayName, u.email, u.username, u.status, u.profile_image AS profileImage,
          EXISTS(SELECT 1 FROM user_roles ur JOIN roles r ON r.role_id=ur.role_id WHERE ur.user_id=u.user_id AND r.role_key='ATHLETE') AS isAthlete,
          (SELECT GROUP_CONCAT(DISTINCT r.role_key ORDER BY r.role_key SEPARATOR ',') FROM user_roles ur JOIN roles r ON r.role_id=ur.role_id WHERE ur.user_id=u.user_id) AS roles
         FROM users u
         ORDER BY u.display_name, u.user_id`
      );
      return { ok: true, data: { users } };
    }
  );

  app.get(
    "/api/v1/team-accounts/:userId/dashboard",
    { preHandler: [auth.requireAuth] },
    async (request, reply) => {
      if (!permitted(request, reply)) return;
      const params = request.params as { userId?: string };
      const id = z.string().uuid().safeParse(params.userId);
      if (!id.success) {
        return reply.status(400).send(apiError(reasonCodes.VALIDATION_ERROR, "Invalid account ID"));
      }
      const targetUserId = id.data;
      const [profiles] = await pool.query<RowDataPacket[]>(
        "SELECT user_id AS userId, display_name AS displayName, username, email, status, profile_image AS profileImage FROM users WHERE user_id=?",
        [targetUserId]
      );
      if (!profiles[0]) {
        return reply.status(404).send(apiError(reasonCodes.VALIDATION_ERROR, "Account not found"));
      }
      const [roleRows] = await pool.query<RowDataPacket[]>(
        "SELECT DISTINCT r.role_key AS roleKey FROM user_roles ur JOIN roles r ON r.role_id=ur.role_id WHERE ur.user_id=? ORDER BY r.role_key",
        [targetUserId]
      );
      const [teams] = await pool.query<RowDataPacket[]>(
        `SELECT DISTINCT p.tournament_id AS tournamentId, p.team_id AS teamId, p.display_name AS teamName, t.name AS tournamentName,
          a.jersey_number AS jerseyNumber, a.is_mock AS isMock
         FROM tournament_team_profiles p
         JOIN tournaments t ON t.tournament_id=p.tournament_id
         LEFT JOIN tournament_team_athletes a ON a.tournament_id=p.tournament_id AND a.team_id=p.team_id AND a.active=1
         WHERE a.athlete_user_id=? OR p.coach_user_id=?
         ORDER BY t.name, p.display_name`,
        [targetUserId, targetUserId]
      );
      const [matches] = await pool.query<RowDataPacket[]>(
        `SELECT DISTINCT m.match_id AS matchId, m.scheduled_at AS scheduledAt, m.status, COALESCE(t.name,'') AS tournamentName,
          COALESCE(hp.display_name, home.name) AS homeName, COALESCE(ap.display_name, away.name) AS awayName
         FROM matches m
         LEFT JOIN tournaments t ON t.tournament_id=m.tournament_id
         LEFT JOIN tournament_team_profiles p ON p.tournament_id=m.tournament_id AND p.team_id IN (m.home_team_id, m.away_team_id)
         LEFT JOIN tournament_team_athletes a ON a.tournament_id=p.tournament_id AND a.team_id=p.team_id AND a.active=1
         LEFT JOIN match_officials mo ON mo.match_id=m.match_id AND mo.user_id=? AND mo.assignment_status='ACTIVE'
         LEFT JOIN teams home ON home.team_id=m.home_team_id
         LEFT JOIN teams away ON away.team_id=m.away_team_id
         LEFT JOIN tournament_team_profiles hp ON hp.tournament_id=m.tournament_id AND hp.team_id=m.home_team_id
         LEFT JOIN tournament_team_profiles ap ON ap.tournament_id=m.tournament_id AND ap.team_id=m.away_team_id
         WHERE (a.athlete_user_id=? OR p.coach_user_id=? OR mo.user_id IS NOT NULL)
         ORDER BY m.scheduled_at IS NULL, m.scheduled_at DESC
         LIMIT 30`,
        [targetUserId, targetUserId, targetUserId]
      );
      const personalStats = await getPersonalStatsForUser(pool, targetUserId);
      return {
        ok: true,
        data: {
          profile: profiles[0],
          roles: roleRows.map((row) => String(row.roleKey)),
          teams: teams.map((team) => ({ ...team, isMock: Boolean(team.isMock) })),
          matches,
          personalStats
        }
      };
    }
  );

  app.put(
    "/api/v1/team-accounts/:userId/credentials",
    { preHandler: [auth.requireAuth, auth.requireCsrf] },
    async (request, reply) => {
      if (!permitted(request, reply)) return;
      const actor = request.user as AuthenticatedUser | undefined;
      const params = request.params as { userId?: string };
      const id = z.string().uuid().safeParse(params.userId);
      const input = adminCredentialsSchema.safeParse(request.body);
      if (!id.success || !input.success) {
        return reply
          .status(400)
          .send(apiError(reasonCodes.VALIDATION_ERROR, "Invalid account credentials input"));
      }
      const [existing] = await pool.query<RowDataPacket[]>(
        "SELECT user_id, username, email, status FROM users WHERE user_id=?",
        [id.data]
      );
      if (!existing[0]) {
        return reply.status(404).send(apiError(reasonCodes.VALIDATION_ERROR, "Account not found"));
      }
      if (
        input.data.roles?.includes("SUPER_ADMIN") &&
        actor?.role !== "SUPER_ADMIN" &&
        !(actor?.roles ?? []).includes("SUPER_ADMIN")
      ) {
        return reply
          .status(403)
          .send(apiError(reasonCodes.FORBIDDEN, "Only SUPER_ADMIN can assign SUPER_ADMIN role"));
      }

      const updates: string[] = [];
      const queryParams: unknown[] = [];
      if (input.data.username !== undefined) {
        updates.push("username=?");
        queryParams.push(input.data.username);
      }
      if (input.data.email !== undefined) {
        updates.push("email=?");
        queryParams.push(input.data.email);
      }
      if (input.data.status !== undefined) {
        updates.push("status=?");
        queryParams.push(input.data.status);
      }
      if (input.data.newPassword !== undefined) {
        updates.push("password_hash=?");
        queryParams.push(await hashPassword(input.data.newPassword));
      }

      if (!updates.length && !input.data.roles) {
        return reply
          .status(400)
          .send(apiError(reasonCodes.VALIDATION_ERROR, "No credential changes provided"));
      }

      if (updates.length) {
        queryParams.push(id.data);
        try {
          await pool.query(`UPDATE users SET ${updates.join(", ")} WHERE user_id=?`, queryParams);
        } catch (error) {
          if ((error as MySqlError).code === "ER_DUP_ENTRY") {
            return reply
              .status(409)
              .send(
                apiError(
                  reasonCodes.DB_CONSTRAINT_ERROR,
                  "Username or email is already used by another account"
                )
              );
          }
          throw error;
        }
      }

      if (input.data.roles) {
        const uniqueRoles = Array.from(new Set(input.data.roles));
        const roleNames: Record<string, string> = {
          VIEWER: "Viewer",
          ATHLETE: "Athlete",
          COACH: "Coach",
          REFEREE: "Referee",
          SCORER: "Scorer",
          ADMIN: "Administrator",
          SUPER_ADMIN: "Super Admin"
        };
        const connection = await pool.getConnection();
        try {
          await connection.beginTransaction();
          for (const rKey of uniqueRoles) {
            await connection.query(
              "INSERT IGNORE INTO roles (role_id, role_key, role_name) VALUES (?, ?, ?)",
              [randomUUID(), rKey, roleNames[rKey] ?? rKey]
            );
          }
          await connection.query("DELETE FROM user_roles WHERE user_id = ?", [id.data]);
          for (const rKey of uniqueRoles) {
            await connection.query(
              "INSERT IGNORE INTO user_roles (user_id, role_id) SELECT ?, role_id FROM roles WHERE role_key = ?",
              [id.data, rKey]
            );
          }
          await connection.commit();
        } catch (err) {
          await connection.rollback();
          throw err;
        } finally {
          connection.release();
        }
      }

      const [updated] = await pool.query<RowDataPacket[]>(
        `SELECT u.user_id AS userId, u.username, u.email, u.status,
          (SELECT GROUP_CONCAT(DISTINCT r.role_key ORDER BY r.role_key SEPARATOR ',') FROM user_roles ur JOIN roles r ON r.role_id=ur.role_id WHERE ur.user_id=u.user_id) AS roles
         FROM users u WHERE u.user_id=?`,
        [id.data]
      );
      return {
        ok: true,
        data: { ...updated[0], passwordUpdated: Boolean(input.data.newPassword) }
      };
    }
  );

  app.put(
    "/api/v1/team-accounts/:userId/profile",
    { preHandler: [auth.requireAuth, auth.requireCsrf] },
    async (request, reply) => {
      if (!permitted(request, reply)) return;
      const params = request.params as { userId?: string };
      const id = z.string().uuid().safeParse(params.userId);
      const input = adminProfileSchema.safeParse(request.body);
      if (!id.success || !input.success) {
        return reply
          .status(400)
          .send(apiError(reasonCodes.VALIDATION_ERROR, "Invalid profile details"));
      }
      const [users] = await pool.query<RowDataPacket[]>(
        "SELECT user_id FROM users WHERE user_id=?",
        [id.data]
      );
      if (!users.length) {
        return reply.status(404).send(apiError(reasonCodes.VALIDATION_ERROR, "Account not found"));
      }
      await pool.query("UPDATE users SET display_name=?, profile_image=? WHERE user_id=?", [
        input.data.displayName,
        input.data.profileImage,
        id.data
      ]);
      return {
        ok: true,
        data: {
          userId: id.data,
          displayName: input.data.displayName,
          profileImage: input.data.profileImage
        }
      };
    }
  );

  app.post(
    "/api/v1/team-accounts",
    { preHandler: [auth.requireAuth, auth.requireCsrf] },
    async (request, reply) => {
      if (!permitted(request, reply)) return;
      const parsed = createTeamAccountSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply
          .status(400)
          .send(apiError(reasonCodes.VALIDATION_ERROR, "Invalid account details"));
      }
      const input = parsed.data;
      const passwordHash = await hashPassword(input.password);
      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        await connection.query(
          "INSERT IGNORE INTO roles (role_id, role_key, role_name) VALUES (?, ?, ?)",
          [randomUUID(), input.role, input.role === "COACH" ? "Coach" : "Athlete"]
        );
        const userId = randomUUID();
        await connection.query(
          "INSERT INTO users (user_id, email, username, display_name, password_hash, status) VALUES (?, ?, ?, ?, ?, 'ACTIVE')",
          [userId, input.email ?? null, input.username ?? null, input.displayName, passwordHash]
        );
        await connection.query(
          "INSERT INTO user_roles (user_id, role_id) SELECT ?, role_id FROM roles WHERE role_key=?",
          [userId, input.role]
        );
        await connection.commit();
        return reply
          .status(201)
          .send({ ok: true, data: { userId, displayName: input.displayName, role: input.role } });
      } catch (error) {
        await connection.rollback();
        if ((error as MySqlError).code === "ER_DUP_ENTRY") {
          return reply
            .status(409)
            .send(
              apiError(
                reasonCodes.DB_CONSTRAINT_ERROR,
                "Email already exists; select the existing account"
              )
            );
        }
        throw error;
      } finally {
        connection.release();
      }
    }
  );

  app.post(
    "/api/v1/team-accounts/:userId/athlete-role",
    { preHandler: [auth.requireAuth, auth.requireCsrf] },
    async (request, reply) => {
      if (!permitted(request, reply)) return;
      const params = request.params as { userId?: string };
      const parsed = z.string().uuid().safeParse(params.userId);
      if (!parsed.success) {
        return reply.status(400).send(apiError(reasonCodes.VALIDATION_ERROR, "Invalid account"));
      }
      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        const [users] = await connection.query<RowDataPacket[]>(
          "SELECT user_id FROM users WHERE user_id=? AND status='ACTIVE' FOR UPDATE",
          [parsed.data]
        );
        if (!users.length) {
          await connection.rollback();
          return reply
            .status(404)
            .send(apiError(reasonCodes.VALIDATION_ERROR, "Active account not found"));
        }
        await connection.query(
          "INSERT IGNORE INTO roles (role_id, role_key, role_name) VALUES (?, 'ATHLETE', 'Athlete')",
          [randomUUID()]
        );
        await connection.query(
          "INSERT IGNORE INTO user_roles (user_id, role_id) SELECT ?, role_id FROM roles WHERE role_key='ATHLETE'",
          [parsed.data]
        );
        await connection.commit();
        return { ok: true, data: { userId: parsed.data } };
      } catch (error) {
        await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
    }
  );
}
