import type { Pool, RowDataPacket } from "mysql2/promise";

export type TournamentPersonalStat = {
  tournamentId: string;
  tournamentName: string;
  totalMatches: number;
  matchesPlayed: number;
  points: number;
  fouls: number;
  ppg: number;
};

export type PersonalStatsSummary = {
  overall: {
    totalMatches: number;
    matchesPlayed: number;
    totalPoints: number;
    totalFouls: number;
    ppg: number;
  };
  byTournament: TournamentPersonalStat[];
};

type MatchRow = RowDataPacket & {
  matchId: string;
  status: string | null;
  tournamentId: string;
  tournamentName: string;
};

type EventRow = RowDataPacket & {
  matchId: string;
  eventType: string;
  payload: unknown;
};

function parsePayload(raw: unknown): Record<string, unknown> {
  if (!raw) return {};
  if (typeof raw === "string") {
    try {
      const parsed: unknown = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  }
  return typeof raw === "object" ? (raw as Record<string, unknown>) : {};
}

function toFiniteNumber(value: unknown, fallback = 0): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

export async function getPersonalStatsForUser(
  pool: Pool,
  userId: string
): Promise<PersonalStatsSummary> {
  const [matchRows] = await pool.query<MatchRow[]>(
    `SELECT DISTINCT
       m.match_id AS matchId,
       m.status AS status,
       COALESCE(m.tournament_id, 'open') AS tournamentId,
       COALESCE(t.name, 'แมตช์อิสระ / Open Match') AS tournamentName
     FROM matches m
     LEFT JOIN tournaments t ON t.tournament_id = m.tournament_id
     LEFT JOIN tournament_team_profiles p ON p.tournament_id = m.tournament_id AND p.team_id IN (m.home_team_id, m.away_team_id)
     LEFT JOIN tournament_team_athletes a ON a.tournament_id = p.tournament_id AND a.team_id = p.team_id AND a.active = 1
     LEFT JOIN match_officials mo ON mo.match_id = m.match_id AND mo.user_id = ? AND mo.assignment_status = 'ACTIVE'
     LEFT JOIN match_roster_players mrp ON mrp.match_id = m.match_id AND mrp.player_id = ? AND mrp.roster_status <> 'INACTIVE'
     WHERE a.athlete_user_id = ? OR p.coach_user_id = ? OR mo.user_id IS NOT NULL OR mrp.player_id IS NOT NULL`,
    [userId, userId, userId, userId]
  );

  if (matchRows.length === 0) {
    return {
      overall: { totalMatches: 0, matchesPlayed: 0, totalPoints: 0, totalFouls: 0, ppg: 0 },
      byTournament: []
    };
  }

  const matchIds = matchRows.map((row) => String(row.matchId));
  const matchInfoMap = new Map<
    string,
    { tournamentId: string; tournamentName: string; isPlayedStatus: boolean }
  >();
  const tournamentMap = new Map<string, TournamentPersonalStat>();

  for (const row of matchRows) {
    const matchId = String(row.matchId);
    const tournamentId = String(row.tournamentId);
    const tournamentName = String(row.tournamentName);
    const status = String(row.status ?? "").toUpperCase();
    const isPlayedStatus =
      status === "LIVE" ||
      status === "IN_PROGRESS" ||
      status === "PAUSED" ||
      status === "FINISHED" ||
      status === "COMPLETED" ||
      status === "FINAL";

    matchInfoMap.set(matchId, { tournamentId, tournamentName, isPlayedStatus });

    let tStat = tournamentMap.get(tournamentId);
    if (!tStat) {
      tStat = {
        tournamentId,
        tournamentName,
        totalMatches: 0,
        matchesPlayed: 0,
        points: 0,
        fouls: 0,
        ppg: 0
      };
      tournamentMap.set(tournamentId, tStat);
    }

    tStat.totalMatches += 1;
    if (isPlayedStatus) {
      tStat.matchesPlayed += 1;
    }
  }

  const [eventRows] = await pool.query<EventRow[]>(
    `SELECT match_id AS matchId, event_type AS eventType, payload
     FROM match_events
     WHERE match_id IN (?)
       AND event_type IN ('SCORE_ADDED', 'SCORE_REMOVED_BY_CORRECTION', 'SCORE_CORRECTED', 'PLAYER_FOUL_ADDED', 'PLAYER_FOUL_CORRECTED')`,
    [matchIds]
  );

  const matchesWithPlayerActivity = new Set<string>();
  let totalPoints = 0;
  let totalFouls = 0;

  for (const ev of eventRows) {
    const payload = parsePayload(ev.payload);
    const playerId = typeof payload.playerId === "string" ? payload.playerId : null;
    if (playerId !== userId) continue;

    const matchId = String(ev.matchId);
    const info = matchInfoMap.get(matchId);
    if (!info) continue;

    const tStat = tournamentMap.get(info.tournamentId);
    if (!tStat) continue;

    matchesWithPlayerActivity.add(matchId);

    switch (String(ev.eventType)) {
      case "SCORE_ADDED": {
        const pts = toFiniteNumber(payload.points, 0);
        totalPoints += pts;
        tStat.points += pts;
        break;
      }
      case "SCORE_REMOVED_BY_CORRECTION": {
        const removed = toFiniteNumber(payload.points ?? payload.removedPoints, 0);
        totalPoints -= removed;
        tStat.points -= removed;
        break;
      }
      case "SCORE_CORRECTED": {
        const delta = toFiniteNumber(payload.delta, 0);
        totalPoints += delta;
        tStat.points += delta;
        break;
      }
      case "PLAYER_FOUL_ADDED": {
        totalFouls += 1;
        tStat.fouls += 1;
        break;
      }
      case "PLAYER_FOUL_CORRECTED": {
        const delta = toFiniteNumber(payload.delta, 0);
        totalFouls += delta;
        tStat.fouls += delta;
        break;
      }
    }
  }

  for (const matchId of matchesWithPlayerActivity) {
    const info = matchInfoMap.get(matchId);
    if (info && !info.isPlayedStatus) {
      const tStat = tournamentMap.get(info.tournamentId);
      if (tStat) tStat.matchesPlayed += 1;
    }
  }

  totalPoints = Math.max(0, totalPoints);
  totalFouls = Math.max(0, totalFouls);

  const byTournament = Array.from(tournamentMap.values()).map((tStat) => {
    const points = Math.max(0, tStat.points);
    const fouls = Math.max(0, tStat.fouls);
    const ppg = tStat.matchesPlayed > 0 ? Number((points / tStat.matchesPlayed).toFixed(1)) : 0;
    return { ...tStat, points, fouls, ppg };
  });

  const totalMatches = matchRows.length;
  const matchesPlayed = byTournament.reduce((acc, item) => acc + item.matchesPlayed, 0);
  const ppg = matchesPlayed > 0 ? Number((totalPoints / matchesPlayed).toFixed(1)) : 0;

  return {
    overall: {
      totalMatches,
      matchesPlayed,
      totalPoints,
      totalFouls,
      ppg
    },
    byTournament
  };
}
