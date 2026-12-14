import { createHash } from "node:crypto";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import type { Pool, ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { z } from "zod";
import { reasonCodes } from "@basket-scoreboard/api-contracts";
import { apiError } from "../errors/apiErrors.js";
import { MEDIA_URL_REGEX } from "../routes/mediaRoutes.js";

const uuid = z.string().uuid();
const logo = z.string().max(11_184_900).refine((value) => {
  if (MEDIA_URL_REGEX.test(value)) return true;
  const image = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
  if (image) return Buffer.byteLength(image[2]!, "base64") <= 8 * 1024 * 1024;
  try {
    return value.length <= 2048 && new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}, "Logo must be an HTTPS URL, stored media path, or a PNG, JPEG or WebP image up to 8 MiB");

export const teamManagementInputSchema = z.object({
  expectedVersion: z.number().int().nonnegative(),
  name: z.string().trim().min(1).max(200),
  logo: logo.nullable(),
  coachUserId: uuid.nullable(),
  athletes: z.array(z.object({ userId: uuid, jerseyNumber: z.string().trim().max(12).nullable() })).max(200)
}).strict().refine(
  (input) => new Set(input.athletes.map((athlete) => athlete.userId)).size === input.athletes.length,
  { message: "Duplicate athletes are not allowed", path: ["athletes"] }
);

export function registerTournamentTeamManagementRoutes(
  app: FastifyInstance,
  pool: Pool,
  auth: {
    requireAuth: (request: FastifyRequest, reply: FastifyReply) => Promise<unknown>;
    requireCsrf: (request: FastifyRequest, reply: FastifyReply) => Promise<unknown>;
  }
) {
  function authorized(request: FastifyRequest, reply: FastifyReply) {
    const role = request.user?.role as string | undefined;
    if (role === "ADMIN" || role === "SUPER_ADMIN") return true;
    void reply.status(403).send(apiError(reasonCodes.FORBIDDEN, "Admin role is required"));
    return false;
  }

  app.get<{ Params: { tournamentId: string } }>(
    "/api/v1/tournaments/:tournamentId/team-management",
    { preHandler: [auth.requireAuth] },
    async (request, reply) => {
      if (!authorized(request, reply)) return;
      const tournamentId = uuid.parse(request.params.tournamentId);
      const [tournamentRows] = await pool.query<Array<RowDataPacket & { tournament_id: string; name: string }>>(
        "SELECT tournament_id, name FROM tournaments WHERE tournament_id = ?",
        [tournamentId]
      );
      if (!tournamentRows[0]) {
        return reply.status(404).send(apiError(reasonCodes.VALIDATION_ERROR, "Tournament not found"));
      }
      const [teams] = await pool.query<RowDataPacket[]>(
        `SELECT t.team_id AS teamId, COALESCE(p.display_name, t.name) AS name, p.logo, p.version,
          CASE WHEN t.tournament_id=? THEN 1 ELSE 0 END AS currentlyAssigned,
          u.display_name AS coachName,
          (SELECT COUNT(*) FROM tournament_team_athletes a WHERE a.tournament_id=? AND a.team_id=t.team_id AND a.active=1) AS athleteCount
         FROM teams t
         LEFT JOIN tournament_team_profiles p ON p.team_id=t.team_id AND p.tournament_id=?
         LEFT JOIN users u ON u.user_id=p.coach_user_id
         WHERE t.tournament_id=? OR p.team_id IS NOT NULL ORDER BY name`,
        [tournamentId, tournamentId, tournamentId, tournamentId]
      );
      return { ok: true, data: { tournament: { tournamentId, name: tournamentRows[0].name }, teams } };
    }
  );

  app.get<{ Params: { tournamentId: string; teamId: string } }>(
    "/api/v1/tournaments/:tournamentId/teams/:teamId/management",
    { preHandler: [auth.requireAuth] },
    async (request, reply) => {
      if (!authorized(request, reply)) return;
      const tournamentId = uuid.parse(request.params.tournamentId);
      const teamId = uuid.parse(request.params.teamId);
      const [rows] = await pool.query<Array<RowDataPacket & { version: number | string }>>(
        `SELECT t.team_id AS teamId, COALESCE(p.display_name,t.name) AS name,
          p.logo, p.coach_user_id AS coachUserId, COALESCE(p.version,0) AS version,
          CASE WHEN t.tournament_id=? THEN 1 ELSE 0 END AS currentlyAssigned
         FROM teams t
         LEFT JOIN tournament_team_profiles p ON p.team_id=t.team_id AND p.tournament_id=?
         WHERE t.team_id=? AND (t.tournament_id=? OR p.team_id IS NOT NULL)`,
        [tournamentId, tournamentId, teamId, tournamentId]
      );
      if (!rows[0]) {
        return reply.status(404).send(apiError(reasonCodes.VALIDATION_ERROR, "Team not found in tournament"));
      }
      const [athletes] = await pool.query<Array<RowDataPacket & { isMock: number | boolean }>>(
        `SELECT a.athlete_user_id AS userId, a.jersey_number AS jerseyNumber,
          u.display_name AS displayName, u.username, u.status, u.profile_image AS profileImage, a.is_mock AS isMock
         FROM tournament_team_athletes a
         JOIN users u ON u.user_id=a.athlete_user_id
         WHERE a.tournament_id=? AND a.team_id=? AND a.active=1 ORDER BY u.display_name`,
        [tournamentId, teamId]
      );
      const [candidates] = await pool.query<RowDataPacket[]>(
        `SELECT DISTINCT u.user_id AS userId, u.display_name AS displayName, u.status, u.profile_image AS profileImage, r.role_key AS role,
          a.team_id AS otherTeamId, COALESCE(p.display_name, other_team.name) AS otherTeamName
         FROM users u
         JOIN user_roles ur ON ur.user_id=u.user_id
         JOIN roles r ON r.role_id=ur.role_id
         LEFT JOIN tournament_team_athletes a ON a.athlete_user_id=u.user_id AND a.tournament_id=? AND a.team_id<>? AND a.active=1
         LEFT JOIN teams other_team ON other_team.team_id=a.team_id
         LEFT JOIN tournament_team_profiles p ON p.tournament_id=a.tournament_id AND p.team_id=a.team_id
         WHERE u.status='ACTIVE' AND r.role_key IN ('ATHLETE','COACH') ORDER BY u.display_name`,
        [tournamentId, teamId]
      );
      return {
        ok: true,
        data: {
          team: { ...rows[0], version: Number(rows[0].version) },
          athletes: athletes.map((athlete) => ({ ...athlete, isMock: Boolean(athlete.isMock) })),
          candidates
        }
      };
    }
  );

  app.put<{ Params: { tournamentId: string; teamId: string } }>(
    "/api/v1/tournaments/:tournamentId/teams/:teamId/management",
    { preHandler: [auth.requireAuth, auth.requireCsrf] },
    async (request, reply) => {
      if (!authorized(request, reply)) return;
      const tournamentId = uuid.parse(request.params.tournamentId);
      const teamId = uuid.parse(request.params.teamId);
      const commandId = uuid.parse(request.headers["idempotency-key"]);
      const input = teamManagementInputSchema.parse(request.body);
      const actorId = request.user!.userId;
      const payloadHash = createHash("sha256")
        .update(JSON.stringify({ tournamentId, teamId, actorId, input }))
        .digest("hex");

      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        const [tournaments] = await connection.query<RowDataPacket[]>(
          "SELECT tournament_id FROM tournaments WHERE tournament_id=? FOR UPDATE",
          [tournamentId]
        );
        if (!tournaments[0]) {
          await connection.rollback();
          return reply.status(404).send(apiError(reasonCodes.VALIDATION_ERROR, "Tournament not found"));
        }
        const [teamRows] = await connection.query<Array<RowDataPacket & { name: string; tournament_id: string | null }>>(
          "SELECT name, tournament_id FROM teams WHERE team_id=? FOR UPDATE",
          [teamId]
        );
        if (!teamRows[0]) {
          await connection.rollback();
          return reply.status(404).send(apiError(reasonCodes.VALIDATION_ERROR, "Team not found in tournament"));
        }
        const [existingProfiles] = await connection.query<Array<RowDataPacket & { version: number | string }>>(
          "SELECT version FROM tournament_team_profiles WHERE tournament_id=? AND team_id=? FOR UPDATE",
          [tournamentId, teamId]
        );
        if (teamRows[0].tournament_id !== tournamentId && !existingProfiles[0]) {
          await connection.rollback();
          return reply.status(404).send(apiError(reasonCodes.VALIDATION_ERROR, "Team not found in tournament"));
        }
        const [commands] = await connection.query<Array<RowDataPacket & { payload_hash: string; result_version: number | string }>>(
          "SELECT payload_hash, result_version FROM tournament_team_commands WHERE command_id=?",
          [commandId]
        );
        if (commands[0]) {
          await connection.rollback();
          if (commands[0].payload_hash !== payloadHash) {
            return reply.status(409).send(apiError(reasonCodes.VALIDATION_ERROR, "Command ID already used with different data"));
          }
          return { ok: true, data: { version: Number(commands[0].result_version) } };
        }
        await connection.query(
          "INSERT IGNORE INTO tournament_team_profiles (tournament_id, team_id, display_name) VALUES (?, ?, ?)",
          [tournamentId, teamId, teamRows[0].name]
        );
        const [profiles] = await connection.query<Array<RowDataPacket & { version: number | string; coach_user_id: string | null }>>(
          "SELECT version, coach_user_id FROM tournament_team_profiles WHERE tournament_id=? AND team_id=? FOR UPDATE",
          [tournamentId, teamId]
        );
        if (Number(profiles[0]?.version) !== input.expectedVersion) {
          await connection.rollback();
          return reply.status(409).send(apiError(reasonCodes.VALIDATION_ERROR, "Team details changed; reload before saving"));
        }
        const ids = [...new Set([...input.athletes.map((a) => a.userId), ...(input.coachUserId ? [input.coachUserId] : [])])];
        if (ids.length) {
          const [users] = await connection.query<Array<RowDataPacket & { user_id: string; role_key: string }>>(
            `SELECT u.user_id, r.role_key FROM users u
             JOIN user_roles ur ON ur.user_id=u.user_id
             JOIN roles r ON r.role_id=ur.role_id
             WHERE u.status='ACTIVE' AND u.user_id IN (?) AND r.role_key IN ('ATHLETE','COACH')`,
            [ids]
          );
          const [existingAthletes] = await connection.query<Array<RowDataPacket & { athlete_user_id: string }>>(
            "SELECT athlete_user_id FROM tournament_team_athletes WHERE tournament_id=? AND team_id=? AND active=1",
            [tournamentId, teamId]
          );
          const hasRole = (id: string, role: string) => users.some((row) => row.user_id === id && row.role_key === role);
          const canKeepAthlete = (id: string) => existingAthletes.some((row) => row.athlete_user_id === id);
          if (
            (input.coachUserId && !hasRole(input.coachUserId, "COACH") && input.coachUserId !== profiles[0]?.coach_user_id) ||
            input.athletes.some((athlete) => !hasRole(athlete.userId, "ATHLETE") && !canKeepAthlete(athlete.userId))
          ) {
            await connection.rollback();
            return reply.status(400).send(apiError(reasonCodes.VALIDATION_ERROR, "Select active registered coach and athlete accounts"));
          }
        }
        if (input.athletes.length) {
          const [conflicts] = await connection.query<RowDataPacket[]>(
            "SELECT athlete_user_id FROM tournament_team_athletes WHERE tournament_id=? AND team_id<>? AND active=1 AND athlete_user_id IN (?) LIMIT 1 FOR UPDATE",
            [tournamentId, teamId, input.athletes.map((athlete) => athlete.userId)]
          );
          if (conflicts.length) {
            await connection.rollback();
            return reply.status(409).send(apiError(reasonCodes.DB_CONSTRAINT_ERROR, "Athlete already belongs to another team in this tournament"));
          }
        }
        await connection.query(
          "UPDATE tournament_team_profiles SET display_name=?, logo=?, coach_user_id=?, version=version+1 WHERE tournament_id=? AND team_id=?",
          [input.name, input.logo, input.coachUserId, tournamentId, teamId]
        );
        await connection.query(
          "UPDATE tournament_team_athletes SET active=0 WHERE tournament_id=? AND team_id=?",
          [tournamentId, teamId]
        );
        for (const athlete of input.athletes) {
          const [updated] = await connection.query<ResultSetHeader>(
            "UPDATE tournament_team_athletes SET jersey_number=?, active=1 WHERE tournament_id=? AND team_id=? AND athlete_user_id=?",
            [athlete.jerseyNumber || null, tournamentId, teamId, athlete.userId]
          );
          if (!updated.affectedRows) {
            await connection.query(
              "INSERT INTO tournament_team_athletes (tournament_id, team_id, athlete_user_id, jersey_number, active) VALUES (?, ?, ?, ?, 1)",
              [tournamentId, teamId, athlete.userId, athlete.jerseyNumber || null]
            );
          }
        }
        const version = input.expectedVersion + 1;
        await connection.query(
          "INSERT INTO tournament_team_commands (command_id, tournament_id, team_id, actor_user_id, payload_hash, result_version) VALUES (?, ?, ?, ?, ?, ?)",
          [commandId, tournamentId, teamId, actorId, payloadHash, version]
        );
        await connection.commit();
        return { ok: true, data: { version } };
      } catch (error) {
        await connection.rollback();
        const databaseError = error as { code?: string; sqlMessage?: string; message?: string };
        if (
          databaseError.code === "ER_DUP_ENTRY" &&
          String(databaseError.sqlMessage ?? databaseError.message ?? "").includes("uq_tournament_one_active_team")
        ) {
          return reply.status(409).send(apiError(reasonCodes.DB_CONSTRAINT_ERROR, "Athlete already belongs to another team in this tournament"));
        }
        throw error;
      } finally {
        connection.release();
      }
    }
  );
}
