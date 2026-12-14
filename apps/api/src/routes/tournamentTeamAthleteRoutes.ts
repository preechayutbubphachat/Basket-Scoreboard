import { randomBytes, randomInt, randomUUID } from "node:crypto";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import type { Pool, PoolConnection, ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { z } from "zod";
import { reasonCodes } from "@basket-scoreboard/api-contracts";
import { apiError } from "../errors/apiErrors.js";

const MOCK_THAI_NAMES = [
  "ก้อง", "เจมส์", "ไทเกอร์", "บอส", "มาร์ค", "นนท์", "ต้น", "อาร์ม", "ฟลุ๊ค", "เต้",
  "ปอนด์", "นิว", "เบส", "พีท", "โอ๊ต", "แม็กซ์", "วิน", "ภีม", "คิว", "ดิน",
  "แบงค์", "เกมส์", "ต้า", "ท็อป", "บูม", "ปิง", "โฟล์ค", "เชน", "นัท", "ภูมิ"
];

export function generateRandomMockAthleteIdentity() {
  const nickname = MOCK_THAI_NAMES[randomInt(0, MOCK_THAI_NAMES.length)] ?? "นักกีฬา";
  const tag = String(randomInt(100, 1000));
  const suffix = randomBytes(3).toString("hex");
  return {
    displayName: `${nickname} #${tag} (ชั่วคราว)`,
    username: `temp_${suffix}`
  };
}

export function registerTournamentTeamAthleteRoutes(
  app: FastifyInstance,
  pool: Pool,
  auth: {
    requireAuth: (request: FastifyRequest, reply: FastifyReply) => Promise<unknown>;
    requireCsrf: (request: FastifyRequest, reply: FastifyReply) => Promise<unknown>;
  }
) {
  function ensureAdmin(request: FastifyRequest, reply: FastifyReply) {
    const user = request.user;
    if (user && ([user.role, ...(user.roles ?? [])] as string[]).some((role) => role === "ADMIN" || role === "SUPER_ADMIN")) {
      return true;
    }
    void reply.status(403).send(apiError(reasonCodes.FORBIDDEN, "Admin role is required"));
    return false;
  }

  async function lockOrInitTeamProfile(connection: PoolConnection, tournamentId: string, teamId: string) {
    const [teamRows] = await connection.query<Array<RowDataPacket & { name: string; tournament_id: string | null }>>(
      "SELECT name, tournament_id FROM teams WHERE team_id=? FOR UPDATE",
      [teamId]
    );
    if (!teamRows[0]) return null;
    const [existingProfiles] = await connection.query<Array<RowDataPacket & { version: number | string }>>(
      "SELECT version FROM tournament_team_profiles WHERE tournament_id=? AND team_id=? FOR UPDATE",
      [tournamentId, teamId]
    );
    if (teamRows[0].tournament_id !== tournamentId && !existingProfiles[0]) return null;
    await connection.query(
      "INSERT IGNORE INTO tournament_team_profiles (tournament_id, team_id, display_name) VALUES (?, ?, ?)",
      [tournamentId, teamId, teamRows[0].name]
    );
    const [profiles] = await connection.query<Array<RowDataPacket & { version: number | string }>>(
      "SELECT version FROM tournament_team_profiles WHERE tournament_id=? AND team_id=? FOR UPDATE",
      [tournamentId, teamId]
    );
    if (!profiles[0]) return null;
    return { version: Number(profiles[0].version) };
  }

  app.post(
    "/api/v1/tournaments/:tournamentId/teams/:teamId/mock-athlete",
    { preHandler: [auth.requireAuth, auth.requireCsrf] },
    async (request, reply) => {
      if (!ensureAdmin(request, reply)) return;
      const params = z.object({ tournamentId: z.string().uuid(), teamId: z.string().uuid() }).safeParse(request.params);
      if (!params.success) {
        return reply.status(400).send(apiError(reasonCodes.VALIDATION_ERROR, "Invalid tournament or team"));
      }
      const { tournamentId, teamId } = params.data;
      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        const profile = await lockOrInitTeamProfile(connection, tournamentId, teamId);
        if (!profile) {
          await connection.rollback();
          return reply.status(404).send(apiError(reasonCodes.VALIDATION_ERROR, "Team not found in tournament"));
        }
        const userId = randomUUID();
        const { displayName, username } = generateRandomMockAthleteIdentity();
        await connection.query(
          "INSERT INTO users (user_id,username,display_name,status) VALUES (?,?,?,'ACTIVE')",
          [userId, username, displayName]
        );
        await connection.query(
          "INSERT IGNORE INTO roles (role_id,role_key,role_name) VALUES (?,'ATHLETE','Athlete')",
          [randomUUID()]
        );
        await connection.query(
          "INSERT INTO user_roles (user_id,role_id) SELECT ?,role_id FROM roles WHERE role_key='ATHLETE'",
          [userId]
        );
        await connection.query(
          "INSERT INTO tournament_team_athletes (tournament_id,team_id,athlete_user_id,active,is_mock) VALUES (?,?,?,1,1)",
          [tournamentId, teamId, userId]
        );
        await connection.query(
          "UPDATE tournament_team_profiles SET version=version+1 WHERE tournament_id=? AND team_id=?",
          [tournamentId, teamId]
        );
        await connection.commit();
        return reply.status(201).send({
          ok: true,
          data: {
            userId,
            displayName,
            username,
            status: "ACTIVE",
            profileImage: null,
            jerseyNumber: null,
            isMock: true,
            version: profile.version + 1
          }
        });
      } catch (error) {
        await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
    }
  );

  app.post(
    "/api/v1/tournaments/:tournamentId/teams/:teamId/transfer-athlete",
    { preHandler: [auth.requireAuth, auth.requireCsrf] },
    async (request, reply) => {
      if (!ensureAdmin(request, reply)) return;
      const params = z.object({ tournamentId: z.string().uuid(), teamId: z.string().uuid() }).safeParse(request.params);
      const body = z.object({ athleteUserId: z.string().uuid() }).strict().safeParse(request.body);
      if (!params.success || !body.success) {
        return reply.status(400).send(apiError(reasonCodes.VALIDATION_ERROR, "Invalid transfer request"));
      }
      const { tournamentId, teamId } = params.data;
      const { athleteUserId } = body.data;
      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        const profile = await lockOrInitTeamProfile(connection, tournamentId, teamId);
        if (!profile) {
          await connection.rollback();
          return reply.status(404).send(apiError(reasonCodes.VALIDATION_ERROR, "Target team not found in tournament"));
        }
        const [athletes] = await connection.query<Array<RowDataPacket & {
          userId: string;
          displayName: string;
          username: string | null;
          status: string;
          profileImage: string | null;
        }>>(
          `SELECT u.user_id AS userId, u.display_name AS displayName, u.username, u.status, u.profile_image AS profileImage
           FROM users u
           JOIN user_roles ur ON ur.user_id=u.user_id
           JOIN roles r ON r.role_id=ur.role_id
           WHERE u.user_id=? AND u.status='ACTIVE' AND r.role_key='ATHLETE' LIMIT 1`,
          [athleteUserId]
        );
        const athlete = athletes[0];
        if (!athlete) {
          await connection.rollback();
          return reply.status(404).send(apiError(reasonCodes.VALIDATION_ERROR, "Active athlete account not found"));
        }
        const [previousTeams] = await connection.query<Array<RowDataPacket & {
          teamId: string;
          jerseyNumber: string | null;
          isMock: number | boolean;
        }>>(
          "SELECT team_id AS teamId, jersey_number AS jerseyNumber, is_mock AS isMock FROM tournament_team_athletes WHERE tournament_id=? AND athlete_user_id=? AND team_id<>? AND active=1 FOR UPDATE",
          [tournamentId, athleteUserId, teamId]
        );
        if (previousTeams.length > 0) {
          await connection.query(
            "UPDATE tournament_team_athletes SET active=0 WHERE tournament_id=? AND athlete_user_id=? AND team_id<>?",
            [tournamentId, athleteUserId, teamId]
          );
          for (const prev of previousTeams) {
            await connection.query(
              "UPDATE tournament_team_profiles SET version=version+1 WHERE tournament_id=? AND team_id=?",
              [tournamentId, prev.teamId]
            );
          }
        }
        const inheritedJersey = previousTeams[0]?.jerseyNumber ?? null;
        const inheritedMock = Boolean(previousTeams[0]?.isMock);
        const [updated] = await connection.query<ResultSetHeader>(
          "UPDATE tournament_team_athletes SET active=1, jersey_number=COALESCE(jersey_number, ?) WHERE tournament_id=? AND team_id=? AND athlete_user_id=?",
          [inheritedJersey, tournamentId, teamId, athleteUserId]
        );
        if (!updated.affectedRows) {
          await connection.query(
            "INSERT INTO tournament_team_athletes (tournament_id,team_id,athlete_user_id,jersey_number,active,is_mock) VALUES (?,?,?,?,1,?)",
            [tournamentId, teamId, athleteUserId, inheritedJersey, inheritedMock ? 1 : 0]
          );
        }
        await connection.query(
          "UPDATE tournament_team_profiles SET version=version+1 WHERE tournament_id=? AND team_id=?",
          [tournamentId, teamId]
        );
        await connection.commit();
        return reply.status(200).send({
          ok: true,
          data: {
            userId: athlete.userId,
            displayName: athlete.displayName,
            username: athlete.username ?? null,
            status: athlete.status,
            profileImage: athlete.profileImage ?? null,
            jerseyNumber: inheritedJersey,
            isMock: inheritedMock,
            version: profile.version + 1
          }
        });
      } catch (error) {
        await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
    }
  );

  app.get(
    "/api/v1/tournaments/:tournamentId/teams/:teamId/copyable-rosters",
    { preHandler: [auth.requireAuth] },
    async (request, reply) => {
      if (!ensureAdmin(request, reply)) return;
      const params = z.object({ tournamentId: z.string().uuid(), teamId: z.string().uuid() }).safeParse(request.params);
      if (!params.success) {
        return reply.status(400).send(apiError(reasonCodes.VALIDATION_ERROR, "Invalid tournament or team"));
      }
      const { tournamentId, teamId } = params.data;
      const [rows] = await pool.query<RowDataPacket[]>(
        `SELECT t.tournament_id AS sourceTournamentId, t.name AS sourceTournamentName, t.starts_at AS startsAt,
          a.athlete_user_id AS userId, a.jersey_number AS jerseyNumber, a.is_mock AS isMock,
          u.display_name AS displayName, u.username, u.status, u.profile_image AS profileImage,
          curr_other.team_id AS currentOtherTeamId, COALESCE(curr_p.display_name, curr_t.name) AS currentOtherTeamName,
          CASE WHEN curr_self.athlete_user_id IS NOT NULL THEN 1 ELSE 0 END AS alreadyOnThisTeam
         FROM tournament_team_athletes a
         JOIN tournaments t ON t.tournament_id=a.tournament_id
         JOIN users u ON u.user_id=a.athlete_user_id
         LEFT JOIN tournament_team_athletes curr_self ON curr_self.tournament_id=? AND curr_self.team_id=? AND curr_self.athlete_user_id=a.athlete_user_id AND curr_self.active=1
         LEFT JOIN tournament_team_athletes curr_other ON curr_other.tournament_id=? AND curr_other.team_id<>? AND curr_other.athlete_user_id=a.athlete_user_id AND curr_other.active=1
         LEFT JOIN teams curr_t ON curr_t.team_id=curr_other.team_id
         LEFT JOIN tournament_team_profiles curr_p ON curr_p.tournament_id=curr_other.tournament_id AND curr_p.team_id=curr_other.team_id
         WHERE a.team_id=? AND a.tournament_id<>? AND a.active=1 AND u.status='ACTIVE'
         ORDER BY t.starts_at DESC, t.name ASC, u.display_name ASC`,
        [tournamentId, teamId, tournamentId, teamId, teamId, tournamentId]
      );
      const grouped = new Map<string, { tournamentId: string; tournamentName: string; athletes: unknown[] }>();
      for (const row of rows) {
        const key = String(row.sourceTournamentId);
        let group = grouped.get(key);
        if (!group) {
          group = {
            tournamentId: key,
            tournamentName: String(row.sourceTournamentName),
            athletes: []
          };
          grouped.set(key, group);
        }
        group.athletes.push({
          userId: String(row.userId),
          displayName: String(row.displayName),
          username: row.username ?? null,
          status: String(row.status),
          profileImage: row.profileImage ?? null,
          jerseyNumber: row.jerseyNumber ?? null,
          isMock: Boolean(row.isMock),
          alreadyOnThisTeam: Boolean(row.alreadyOnThisTeam),
          otherTeamName: row.currentOtherTeamName ?? null
        });
      }
      return { ok: true, data: { sources: Array.from(grouped.values()) } };
    }
  );
}
