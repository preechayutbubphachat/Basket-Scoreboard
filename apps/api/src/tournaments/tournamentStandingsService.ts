import type { Pool, RowDataPacket } from "mysql2/promise";
import type {
  TournamentStandingsResponse,
  TournamentStandingsRow
} from "@basket-scoreboard/api-contracts";
import { parseJsonField } from "../matchEventStore/json.js";
import { getTournamentSummary } from "./tournamentScheduleService.js";

const STANDINGS_RULES_NOTICE =
  "[NEEDS SOURCE] Missing governing document: official tournament standings and tiebreak rules.";

type StandingsMatchRow = RowDataPacket & {
  match_id: string;
  home_team_id: string | null;
  home_team_name: string | null;
  away_team_id: string | null;
  away_team_name: string | null;
  match_status: string | null;
  projection_data: unknown | null;
};

type ProjectionLike = {
  status?: unknown;
  homeScore?: unknown;
  awayScore?: unknown;
};

type MutableStandingsRow = TournamentStandingsRow & {
  unresolvedResult: boolean;
};

export async function getTournamentStandings(
  pool: Pool,
  tournamentId: string,
  options: { publicOnly?: boolean } = {}
): Promise<TournamentStandingsResponse | null> {
  const tournament = await getTournamentSummary(pool, tournamentId, options);
  if (!tournament) {
    return null;
  }

  const publicMatchFilter = options.publicOnly
    ? "AND m.status IN ('SCHEDULED', 'LIVE', 'FINAL', 'FINISHED')"
    : "";

  const [rows] = await pool.query<StandingsMatchRow[]>(
    `
    SELECT
      m.match_id,
      m.home_team_id,
      home.name AS home_team_name,
      m.away_team_id,
      away.name AS away_team_name,
      m.status AS match_status,
      mp.projection_data
    FROM matches m
    LEFT JOIN teams home ON home.team_id = m.home_team_id
    LEFT JOIN teams away ON away.team_id = m.away_team_id
    LEFT JOIN match_projections mp ON mp.match_id = m.match_id
      AND mp.projection_type = 'scoreboard'
    WHERE m.tournament_id = ?
      ${publicMatchFilter}
    ORDER BY m.scheduled_at IS NULL, m.scheduled_at ASC, m.created_at ASC
    `,
    [tournamentId]
  );

  const teams = new Map<string, MutableStandingsRow>();
  let finishedMatchCount = 0;
  let excludedMatchCount = 0;

  for (const row of rows) {
    const projection = row.projection_data ? parseJsonField<ProjectionLike>(row.projection_data) ?? {} : {};
    const status = stringOrNull(projection.status) ?? row.match_status ?? "SCHEDULED";
    if (options.publicOnly && isUnpublishedMatchStatus(row.match_status ?? status)) {
      continue;
    }
    const homeScore = numberOrDefault(projection.homeScore, 0);
    const awayScore = numberOrDefault(projection.awayScore, 0);
    const home = row.home_team_id ? getOrCreateRow(teams, row.home_team_id, row.home_team_name ?? "HOME") : null;
    const away = row.away_team_id ? getOrCreateRow(teams, row.away_team_id, row.away_team_name ?? "AWAY") : null;

    if (isFinishedStatus(status)) {
      finishedMatchCount += 1;
      applyFinishedResult(home, away, homeScore, awayScore);
      continue;
    }

    excludedMatchCount += 1;
    if (isLiveStatus(status)) {
      if (home) home.liveMatchesExcluded += 1;
      if (away) away.liveMatchesExcluded += 1;
    } else {
      if (home) home.scheduledMatchesExcluded += 1;
      if (away) away.scheduledMatchesExcluded += 1;
    }
  }

  const sortedRows = Array.from(teams.values()).sort((left, right) => {
    return (
      right.wins - left.wins ||
      right.pointDifferential - left.pointDifferential ||
      right.pointsFor - left.pointsFor ||
      left.teamName.localeCompare(right.teamName)
    );
  });

  markProvisionalTiesAndRanks(sortedRows);

  return {
    tournamentId: tournament.tournamentId,
    tournamentName: tournament.name,
    status: tournament.status,
    isOfficial: false,
    rulesNotice: STANDINGS_RULES_NOTICE,
    generatedAt: new Date().toISOString(),
    rows: sortedRows.map(({ unresolvedResult, ...row }) => row),
    summary: {
      teamCount: sortedRows.length,
      finishedMatchCount,
      excludedMatchCount
    }
  };
}

function getOrCreateRow(teams: Map<string, MutableStandingsRow>, teamId: string, teamName: string) {
  const existing = teams.get(teamId);
  if (existing) {
    if (existing.teamName === "HOME" || existing.teamName === "AWAY") {
      existing.teamName = teamName;
    }
    return existing;
  }

  const created: MutableStandingsRow = {
    rank: 1,
    teamId,
    teamName,
    played: 0,
    wins: 0,
    losses: 0,
    winPct: null,
    pointsFor: 0,
    pointsAgainst: 0,
    pointDifferential: 0,
    finishedMatchesCounted: 0,
    liveMatchesExcluded: 0,
    scheduledMatchesExcluded: 0,
    recentForm: [],
    tieStatus: "CLEAR",
    unresolvedResult: false
  };
  teams.set(teamId, created);
  return created;
}

function applyFinishedResult(
  home: MutableStandingsRow | null,
  away: MutableStandingsRow | null,
  homeScore: number,
  awayScore: number
) {
  if (home) {
    home.played += 1;
    home.pointsFor += homeScore;
    home.pointsAgainst += awayScore;
    home.pointDifferential = home.pointsFor - home.pointsAgainst;
    home.finishedMatchesCounted += 1;
  }

  if (away) {
    away.played += 1;
    away.pointsFor += awayScore;
    away.pointsAgainst += homeScore;
    away.pointDifferential = away.pointsFor - away.pointsAgainst;
    away.finishedMatchesCounted += 1;
  }

  if (homeScore === awayScore) {
    if (home) {
      home.unresolvedResult = true;
      pushRecentForm(home, "T");
      home.winPct = computeWinPct(home.wins, home.played);
    }
    if (away) {
      away.unresolvedResult = true;
      pushRecentForm(away, "T");
      away.winPct = computeWinPct(away.wins, away.played);
    }
    return;
  }

  if (homeScore > awayScore) {
    if (home) {
      home.wins += 1;
      pushRecentForm(home, "W");
      home.winPct = computeWinPct(home.wins, home.played);
    }
    if (away) {
      away.losses += 1;
      pushRecentForm(away, "L");
      away.winPct = computeWinPct(away.wins, away.played);
    }
  } else {
    if (away) {
      away.wins += 1;
      pushRecentForm(away, "W");
      away.winPct = computeWinPct(away.wins, away.played);
    }
    if (home) {
      home.losses += 1;
      pushRecentForm(home, "L");
      home.winPct = computeWinPct(home.wins, home.played);
    }
  }
}

function pushRecentForm(row: MutableStandingsRow, outcome: "W" | "L" | "T") {
  const list = row.recentForm ?? [];
  list.push(outcome);
  row.recentForm = list.slice(-5);
}

function computeWinPct(wins: number, played: number): number | null {
  if (played <= 0) return null;
  return Math.round((wins / played) * 1000) / 1000;
}

function markProvisionalTiesAndRanks(rows: MutableStandingsRow[]) {
  const buckets = new Map<string, MutableStandingsRow[]>();
  for (const row of rows) {
    const key = `${row.wins}:${row.pointDifferential}:${row.pointsFor}`;
    const bucket = buckets.get(key) ?? [];
    bucket.push(row);
    buckets.set(key, bucket);
  }

  let previousKey: string | null = null;
  let currentRank = 1;
  for (let idx = 0; idx < rows.length; idx += 1) {
    const row = rows[idx]!;
    const key = `${row.wins}:${row.pointDifferential}:${row.pointsFor}`;
    if (previousKey !== key) {
      currentRank = idx + 1;
      previousKey = key;
    }
    row.rank = currentRank;
    row.tieStatus = row.unresolvedResult || (buckets.get(key)?.length ?? 0) > 1 ? "TIE_UNRESOLVED" : "CLEAR";
  }
}

function isUnpublishedMatchStatus(status: string) {
  const normalized = status.trim().toUpperCase();
  return normalized === "DRAFT" || normalized === "POSTPONED" || normalized === "CANCELLED";
}

function isFinishedStatus(status: string) {
  const normalized = status.toUpperCase();
  return normalized === "FINISHED" || normalized === "FINAL";
}

function isLiveStatus(status: string) {
  const normalized = status.toUpperCase();
  return normalized === "LIVE" || normalized === "PERIOD_BREAK" || normalized === "TIMEOUT";
}

function numberOrDefault(value: unknown, fallback: number) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function stringOrNull(value: unknown) {
  return typeof value === "string" && value.length > 0 ? value : null;
}
