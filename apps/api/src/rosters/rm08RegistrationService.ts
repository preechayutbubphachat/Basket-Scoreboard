import { randomUUID } from "node:crypto";
import type { Pool, PoolConnection, RowDataPacket } from "mysql2/promise";
import type { ReasonCode } from "@basket-scoreboard/api-contracts";

export class RegistrationBoundaryError extends Error {
  statusCode: number;
  reasonCode: ReasonCode;

  constructor(statusCode: number, reasonCode: ReasonCode, message: string) {
    super(message);
    this.statusCode = statusCode;
    this.reasonCode = reasonCode;
    this.name = "RegistrationBoundaryError";
  }
}

type TeamRow = RowDataPacket & { team_id: string; tournament_id: string | null };
type DivisionRow = RowDataPacket & { division_id: string; competition_id: string; division_code: string };
type RegistrationRow = RowDataPacket & {
  team_division_registration_id: string;
  competition_id: string;
  division_id: string;
  team_id: string;
};
type OfficialRow = RowDataPacket & {
  team_official_registration_id: string;
  team_division_registration_id?: string;
  official_id: string;
  display_name: string;
  role_code: string | null;
  status: string;
};

export async function ensureTeamDivisionRegistration(
  connection: PoolConnection,
  input: { teamId: string; divisionId: string; divisionCode: string }
): Promise<RegistrationRow> {
  const [teamRows] = await connection.query<TeamRow[]>(
    "SELECT team_id, tournament_id FROM teams WHERE team_id = ?",
    [input.teamId]
  );
  const team = teamRows[0];
  if (!team) {
    throw new RegistrationBoundaryError(404, "MATCH_NOT_FOUND", "Team was not found");
  }
  if (!team.tournament_id) {
    throw new RegistrationBoundaryError(
      422,
      "DIVISION_REGISTRATION_REQUIRED",
      "Team must belong to a competition before division registration"
    );
  }

  const [divisionRows] = await connection.query<DivisionRow[]>(
    "SELECT division_id, competition_id, division_code FROM competition_divisions WHERE division_id = ? FOR UPDATE",
    [input.divisionId]
  );
  const division = divisionRows[0];
  if (!division) {
    await connection.query(
      "INSERT INTO competition_divisions (division_id, competition_id, division_code) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE division_id = division_id",
      [input.divisionId, team.tournament_id, input.divisionCode]
    );
    const [createdDivisionRows] = await connection.query<DivisionRow[]>(
      "SELECT division_id, competition_id, division_code FROM competition_divisions WHERE division_id = ? FOR UPDATE",
      [input.divisionId]
    );
    const createdDivision = createdDivisionRows[0];
    if (!createdDivision || createdDivision.competition_id !== team.tournament_id || createdDivision.division_code !== input.divisionCode) {
      throw new RegistrationBoundaryError(422, "VALIDATION_ERROR", "Division identity does not belong to this competition");
    }
  } else if (division.competition_id !== team.tournament_id || division.division_code !== input.divisionCode) {
    throw new RegistrationBoundaryError(422, "VALIDATION_ERROR", "Division identity does not belong to this competition");
  }

  await connection.query(
    "INSERT INTO team_division_registrations (team_division_registration_id, competition_id, division_id, team_id, status) VALUES (?, ?, ?, ?, 'ACTIVE') ON DUPLICATE KEY UPDATE status = 'ACTIVE'",
    [randomUUID(), team.tournament_id, input.divisionId, input.teamId]
  );
  const [registrationRows] = await connection.query<RegistrationRow[]>(
    "SELECT team_division_registration_id, competition_id, division_id, team_id FROM team_division_registrations WHERE competition_id = ? AND division_id = ? AND team_id = ? FOR UPDATE",
    [team.tournament_id, input.divisionId, input.teamId]
  );
  const registration = registrationRows[0];
  if (!registration) {
    throw new RegistrationBoundaryError(500, "DB_CONSTRAINT_ERROR", "Team division registration could not be established");
  }
  return registration;
}

export async function registerTeamOfficial(
  pool: Pool,
  input: {
    teamId: string;
    divisionId: string;
    divisionCode: string;
    officialId: string;
    displayName: string;
    roleCode: string | null;
  }
): Promise<
  | { ok: true; statusCode: number; idempotent: boolean; teamOfficialId: string; activeCount: number }
  | { ok: false; statusCode: number; reasonCode: ReasonCode; message: string }
> {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const parent = await ensureTeamDivisionRegistration(connection, input);

    const [existingRows] = await connection.query<OfficialRow[]>(
      "SELECT team_official_registration_id, team_division_registration_id, official_id, display_name, role_code, status FROM team_official_registrations WHERE team_division_registration_id = ? AND official_id = ? FOR UPDATE",
      [parent.team_division_registration_id, input.officialId]
    );
    const existing = existingRows[0];
    const [countRows] = await connection.query<Array<RowDataPacket & { active_count: number | string }>>(
      "SELECT COUNT(*) AS active_count FROM team_official_registrations WHERE team_division_registration_id = ? AND status = 'ACTIVE'",
      [parent.team_division_registration_id]
    );
    const activeCount = Number(countRows[0]?.active_count ?? 0);

    if (existing?.status === "ACTIVE") {
      await connection.commit();
      return {
        ok: true,
        statusCode: 200,
        idempotent: true,
        teamOfficialId: existing.team_official_registration_id,
        activeCount
      };
    }

    if (activeCount >= 4) {
      await connection.rollback();
      return {
        ok: false,
        statusCode: 409,
        reasonCode: "TEAM_OFFICIAL_LIMIT_REACHED",
        message: "A team may register at most four active team officials"
      };
    }

    if (existing) {
      await connection.query(
        "UPDATE team_official_registrations SET display_name = ?, role_code = ?, status = 'ACTIVE' WHERE team_official_registration_id = ?",
        [input.displayName, input.roleCode ?? null, existing.team_official_registration_id]
      );
    } else {
      await connection.query(
        "INSERT INTO team_official_registrations (team_official_registration_id, team_division_registration_id, official_id, display_name, role_code, status) VALUES (?, ?, ?, ?, ?, 'ACTIVE')",
        [randomUUID(), parent.team_division_registration_id, input.officialId, input.displayName, input.roleCode ?? null]
      );
    }

    const [createdRows] = await connection.query<OfficialRow[]>(
      "SELECT team_official_registration_id FROM team_official_registrations WHERE team_division_registration_id = ? AND official_id = ?",
      [parent.team_division_registration_id, input.officialId]
    );
    await connection.commit();
    return {
      ok: true,
      statusCode: existing ? 200 : 201,
      idempotent: false,
      teamOfficialId: createdRows[0]!.team_official_registration_id,
      activeCount: activeCount + 1
    };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export async function listTeamOfficials(pool: Pool, teamId: string, divisionId: string): Promise<OfficialRow[]> {
  const connection = await pool.getConnection();
  try {
    const [rows] = await connection.query<OfficialRow[]>(
      "SELECT tor.team_official_registration_id, tor.official_id, tor.display_name, tor.role_code, tor.status FROM team_official_registrations tor JOIN team_division_registrations tdr ON tdr.team_division_registration_id = tor.team_division_registration_id WHERE tdr.team_id = ? AND tdr.division_id = ? ORDER BY tor.created_at, tor.official_id",
      [teamId, divisionId]
    );
    return rows;
  } finally {
    connection.release();
  }
}
