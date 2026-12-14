import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import type { Pool, RowDataPacket } from "mysql2/promise";
import { z } from "zod";
import { reasonCodes, type AuthenticatedUser } from "@basket-scoreboard/api-contracts";
import { apiError } from "../errors/apiErrors.js";
import { listPermissionRequests } from "./permissionRequestService.js";
import { MEDIA_URL_REGEX } from "../routes/mediaRoutes.js";
import { getPersonalStatsForUser } from "./personalStatsService.js";

export const profileImageSchema = z
  .string()
  .max(2_796_300)
  .refine((value) => {
    if (MEDIA_URL_REGEX.test(value)) return true;
    if (value.length <= 2048 && /^https:\/\/[^\s<>"']+$/i.test(value)) return true;
    const match = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
    return Boolean(match?.[2] && Buffer.byteLength(match[2], "base64") <= 2 * 1024 * 1024);
  });

type AuthMiddleware = {
  requireAuth: (request: FastifyRequest, reply: FastifyReply) => Promise<unknown>;
  requireCsrf: (request: FastifyRequest, reply: FastifyReply) => Promise<unknown>;
};

type UserProfileRow = RowDataPacket & {
  displayName: string;
  username: string | null;
  email: string | null;
  profileImage: string | null;
};

type DashboardTeamRow = RowDataPacket & {
  tournamentId: string;
  teamId: string;
  teamName: string;
  tournamentName: string;
  jerseyNumber: string | null;
  isMock: number | boolean;
};

type DashboardMatchRow = RowDataPacket & {
  matchId: string;
  scheduledAt: string | Date | null;
  status: string;
  tournamentName: string;
  homeName: string | null;
  awayName: string | null;
};

type CountRow = RowDataPacket & { n: number };

export function registerUserDashboardRoutes(
  app: FastifyInstance,
  pool: Pool,
  auth: AuthMiddleware
) {
  app.get(
    "/api/v1/user/dashboard",
    { preHandler: [auth.requireAuth] },
    async (request) => {
      const user = request.user as AuthenticatedUser;
      const [profiles] = await pool.query<UserProfileRow[]>(
        "SELECT display_name AS displayName, username, email, profile_image AS profileImage FROM users WHERE user_id=? AND status='ACTIVE'",
        [user.userId]
      );
      const [teams] = await pool.query<DashboardTeamRow[]>(
        `SELECT DISTINCT p.tournament_id AS tournamentId, p.team_id AS teamId, p.display_name AS teamName, t.name AS tournamentName,
          a.jersey_number AS jerseyNumber, a.is_mock AS isMock
         FROM tournament_team_profiles p
         JOIN tournaments t ON t.tournament_id=p.tournament_id
         LEFT JOIN tournament_team_athletes a ON a.tournament_id=p.tournament_id AND a.team_id=p.team_id AND a.active=1
         WHERE a.athlete_user_id=? OR p.coach_user_id=?
         ORDER BY t.name, p.display_name`,
        [user.userId, user.userId]
      );
      const [matches] = await pool.query<DashboardMatchRow[]>(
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
           AND m.status IN ('SCHEDULED','LIVE')
         ORDER BY m.scheduled_at IS NULL, m.scheduled_at ASC
         LIMIT 30`,
        [user.userId, user.userId, user.userId]
      );

      const requests = await listPermissionRequests(
        user.role === "SUPER_ADMIN" ? { status: "PENDING" } : { requesterUserId: user.userId }
      );
      const personalStats = await getPersonalStatsForUser(pool, user.userId);
      const isAdmin = [user.role, ...(user.roles ?? [])].some(
        (role) => role === "ADMIN" || role === "SUPER_ADMIN"
      );

      let systemSummary:
        | {
            totalTournaments: number;
            totalTeams: number;
            activeMatches: number;
            totalUsers: number;
          }
        | undefined;

      if (isAdmin) {
        const [[tRows], [teamRows], [mRows], [uRows]] = await Promise.all([
          pool.query<CountRow[]>("SELECT COUNT(*) AS n FROM tournaments"),
          pool.query<CountRow[]>("SELECT COUNT(*) AS n FROM teams"),
          pool.query<CountRow[]>(
            "SELECT COUNT(*) AS n FROM matches WHERE status IN ('SCHEDULED','LIVE')"
          ),
          pool.query<CountRow[]>("SELECT COUNT(*) AS n FROM users WHERE status='ACTIVE'")
        ]);
        systemSummary = {
          totalTournaments: Number(tRows[0]?.n ?? 0),
          totalTeams: Number(teamRows[0]?.n ?? 0),
          activeMatches: Number(mRows[0]?.n ?? 0),
          totalUsers: Number(uRows[0]?.n ?? 0)
        };
      }

      return {
        ok: true,
        data: {
          profile: profiles[0] ?? {
            displayName: user.displayName ?? user.userId,
            username: user.username ?? null,
            email: user.email ?? null,
            profileImage: null
          },
          profileEditable: Boolean(profiles[0]),
          roles: user.roles ?? [user.role],
          teams: teams.map((team) => ({ ...team, isMock: Boolean(team.isMock) })),
          matches,
          personalStats,
          requests: requests.slice(0, 30),
          ...(systemSummary ? { systemSummary } : {})
        }
      };
    }
  );

  app.put(
    "/api/v1/user/profile-image",
    { preHandler: [auth.requireAuth, auth.requireCsrf] },
    async (request, reply) => {
      const input = z.object({ image: profileImageSchema.nullable() }).strict().safeParse(request.body);
      if (!input.success) {
        return reply
          .status(400)
          .send(apiError(reasonCodes.VALIDATION_ERROR, "Choose a PNG, JPEG or WebP image up to 2 MB"));
      }
      const user = request.user as AuthenticatedUser;
      const [users] = await pool.query<RowDataPacket[]>(
        "SELECT user_id FROM users WHERE user_id=? AND status='ACTIVE'",
        [user.userId]
      );
      if (!users.length) {
        return reply
          .status(404)
          .send(apiError(reasonCodes.VALIDATION_ERROR, "Registered account not found"));
      }
      await pool.query("UPDATE users SET profile_image=? WHERE user_id=?", [
        input.data.image,
        user.userId
      ]);
      return { ok: true, data: { profileImage: input.data.image } };
    }
  );

  app.put(
    "/api/v1/user/profile",
    { preHandler: [auth.requireAuth, auth.requireCsrf] },
    async (request, reply) => {
      const input = z
        .object({ displayName: z.string().trim().min(1).max(160) })
        .strict()
        .safeParse(request.body);
      if (!input.success) {
        return reply.status(400).send(apiError(reasonCodes.VALIDATION_ERROR, "Invalid profile name"));
      }
      const user = request.user as AuthenticatedUser;
      const [users] = await pool.query<RowDataPacket[]>(
        "SELECT user_id FROM users WHERE user_id=? AND status='ACTIVE'",
        [user.userId]
      );
      if (!users.length) {
        return reply
          .status(404)
          .send(apiError(reasonCodes.VALIDATION_ERROR, "Registered account not found"));
      }
      await pool.query("UPDATE users SET display_name=? WHERE user_id=?", [
        input.data.displayName,
        user.userId
      ]);
      return { ok: true, data: { displayName: input.data.displayName } };
    }
  );
}
