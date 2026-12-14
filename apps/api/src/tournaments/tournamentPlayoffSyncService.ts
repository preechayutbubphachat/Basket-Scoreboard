import { randomUUID } from "node:crypto";
import type { Pool, RowDataPacket } from "mysql2/promise";
import { getTournamentStandings } from "./tournamentStandingsService.js";

type GroupStanding = {
  groupName: string;
  rows: Array<{
    teamId: string;
    played: number;
    liveMatchesExcluded: number;
    scheduledMatchesExcluded: number;
  }>;
};

type MatchRow = RowDataPacket & {
  match_id: string;
  tournament_id: string | null;
  home_team_id: string | null;
  away_team_id: string | null;
  status: string;
  metadata: unknown;
  projection_data: unknown;
  last_event_seq: number | null;
};

type ParsedMatchItem = {
  row: MatchRow;
  meta: Record<string, unknown>;
  proj: Record<string, unknown>;
  matchId: string;
  roundLabel: string;
  finished: boolean;
  homeTeamId: string | null;
  awayTeamId: string | null;
  winnerTeamId: string | null;
  loserTeamId: string | null;
};

function parseJson(value: unknown): Record<string, unknown> | null {
  if (!value) return null;
  if (typeof value === "object") return value as Record<string, unknown>;
  if (typeof value === "string") {
    try {
      return JSON.parse(value) as Record<string, unknown>;
    } catch {
      return null;
    }
  }
  return null;
}

function isFinishedStatus(status: string | null | undefined): boolean {
  const s = (status ?? "").toUpperCase();
  return s === "FINISHED" || s === "FINAL";
}

function isUnstartedStatus(status: string | null | undefined): boolean {
  const s = (status ?? "").toUpperCase();
  return s === "DRAFT" || s === "SCHEDULED" || s === "READY" || s === "";
}

function normalizeGroupKey(groupName: string): string {
  return groupName.replace(/^(group|กลุ่ม)\s*/i, "").trim().toUpperCase();
}

function resolveGroupRankPlaceholder(placeholder: string, groups: GroupStanding[]): string | null {
  const trimmed = placeholder.trim();
  const thMatch = trimmed.match(/^อันดับ\s*(\d+)\s*กลุ่ม\s*([A-Za-z0-9ก-ฮ]+)$/i);
  const enMatch = trimmed.match(/^(?:rank|seed)?\s*(\d+)(?:st|nd|rd|th)?\s*group\s*([A-Za-z0-9]+)$/i);
  const match = thMatch ?? enMatch;
  if (!match || !match[1] || !match[2]) return null;

  const rank = Number(match[1]);
  const targetGroupKey = match[2].trim().toUpperCase();
  if (!Number.isFinite(rank) || rank < 1) return null;

  const group = groups.find((g) => normalizeGroupKey(g.groupName) === targetGroupKey);
  if (!group || group.rows.length < rank) return null;

  const groupFinished = group.rows.every(
    (row) => row.liveMatchesExcluded === 0 && row.scheduledMatchesExcluded === 0 && row.played > 0
  );
  if (!groupFinished) return null;

  return group.rows[rank - 1]?.teamId ?? null;
}

function matchRoundKeyword(
  roundLabel: string,
  kind: "SF" | "QF" | "R16" | "PO",
  pairNum: number
): boolean {
  const lower = roundLabel.toLowerCase();
  const hasPair =
    roundLabel.includes(`คู่ที่ ${pairNum}`) ||
    lower.includes(`semi-final ${pairNum}`) ||
    lower.includes(`quarter-final ${pairNum}`) ||
    lower.includes(`sf${pairNum}`) ||
    lower.includes(`qf${pairNum}`) ||
    lower.includes(`r16 ${pairNum}`) ||
    lower.includes(`match ${pairNum}`) ||
    new RegExp(`\\b${pairNum}\\b`).test(roundLabel);

  if (!hasPair) return false;
  if (kind === "SF") {
    return (
      (roundLabel.includes("รอบรอง") || lower.includes("semi") || lower.includes("sf")) &&
      !roundLabel.includes("8 ทีม") &&
      !lower.includes("quarter")
    );
  }
  if (kind === "QF") {
    return roundLabel.includes("8 ทีม") || lower.includes("quarter") || lower.includes("qf");
  }
  if (kind === "R16") {
    return roundLabel.includes("16 ทีม") || lower.includes("r16") || lower.includes("round of 16");
  }
  return roundLabel.includes("ตัดเชือก") || lower.includes("playoff");
}

function resolveKnockoutPlaceholder(
  placeholder: string,
  allMatches: ParsedMatchItem[]
): string | null {
  const trimmed = placeholder.trim();
  const isWinner = /^(ผู้ชนะ|winner)/i.test(trimmed);
  const isLoser = /^(ผู้แพ้|loser)/i.test(trimmed);
  if (!isWinner && !isLoser) return null;

  const pairMatch = trimmed.match(/(?:คู่ที่|#|match|sf|qf)\s*(\d+)/i) ?? trimmed.match(/(\d+)\s*$/);
  const pairNum = pairMatch?.[1] ? Number(pairMatch[1]) : NaN;
  if (!Number.isFinite(pairNum) || pairNum < 1) return null;

  let kind: "SF" | "QF" | "R16" | "PO" | null = null;
  if (trimmed.includes("รอบรอง") || /semi|sf/i.test(trimmed)) kind = "SF";
  else if (trimmed.includes("8 ทีม") || /quarter|qf/i.test(trimmed)) kind = "QF";
  else if (trimmed.includes("16 ทีม") || /r16/i.test(trimmed)) kind = "R16";
  else if (trimmed.includes("ตัดเชือก") || /playoff/i.test(trimmed)) kind = "PO";

  if (!kind) return null;

  const source = allMatches.find((m) => matchRoundKeyword(m.roundLabel, kind, pairNum));
  if (!source || !source.finished) return null;

  return isWinner ? source.winnerTeamId : source.loserTeamId;
}

export async function syncTournamentPlayoffAssignments(
  pool: Pool,
  tournamentId: string
): Promise<{ updatedMatchIds: string[] }> {
  const [rows] = await pool.query<MatchRow[]>(
    `
    SELECT
      m.match_id,
      m.tournament_id,
      m.home_team_id,
      m.away_team_id,
      m.status,
      m.metadata,
      mp.projection_data,
      mp.last_event_seq
    FROM matches m
    LEFT JOIN match_projections mp ON mp.match_id = m.match_id
      AND mp.projection_type = 'scoreboard'
    WHERE m.tournament_id = ?
    ORDER BY m.scheduled_at IS NULL, m.scheduled_at ASC, m.created_at ASC
    `,
    [tournamentId]
  );

  const hasUnresolvedPlaceholder = rows.some((row) => {
    const meta = parseJson(row.metadata);
    return Boolean(meta?.homePlaceholder || meta?.awayPlaceholder);
  });
  if (!hasUnresolvedPlaceholder) {
    return { updatedMatchIds: [] };
  }

  const standings = (await getTournamentStandings(pool, tournamentId)) as {
    groups?: GroupStanding[];
  } | null;
  const groups = standings?.groups ?? [];

  const parsedMatches: ParsedMatchItem[] = rows.map((row) => {
    const meta = parseJson(row.metadata) ?? {};
    const proj = parseJson(row.projection_data) ?? {};
    const effectiveStatus = (typeof proj.status === "string" ? proj.status : null) ?? row.status;
    const finished = isFinishedStatus(effectiveStatus);
    const homeScore = typeof proj.homeScore === "number" ? proj.homeScore : 0;
    const awayScore = typeof proj.awayScore === "number" ? proj.awayScore : 0;

    let winnerTeamId: string | null = null;
    let loserTeamId: string | null = null;
    if (finished && row.home_team_id && row.away_team_id) {
      if (proj.winnerSide === "HOME" || homeScore > awayScore) {
        winnerTeamId = row.home_team_id;
        loserTeamId = row.away_team_id;
      } else if (proj.winnerSide === "AWAY" || awayScore > homeScore) {
        winnerTeamId = row.away_team_id;
        loserTeamId = row.home_team_id;
      }
    }

    return {
      row,
      meta,
      proj,
      matchId: row.match_id,
      roundLabel: String(meta.roundLabel ?? meta.localRoundLabel ?? ""),
      finished,
      homeTeamId: row.home_team_id,
      awayTeamId: row.away_team_id,
      winnerTeamId,
      loserTeamId
    };
  });

  const updatedMatchIds: string[] = [];

  for (const item of parsedMatches) {
    const { row, meta, proj } = item;
    const effectiveStatus = (typeof proj.status === "string" ? proj.status : null) ?? row.status;
    const seq = typeof proj.currentSeq === "number" ? proj.currentSeq : (row.last_event_seq ?? 0);
    if (!isUnstartedStatus(effectiveStatus) || seq > 0) continue;

    const homePlaceholder =
      typeof meta.homePlaceholder === "string" ? meta.homePlaceholder.trim() : null;
    const awayPlaceholder =
      typeof meta.awayPlaceholder === "string" ? meta.awayPlaceholder.trim() : null;
    if (!homePlaceholder && !awayPlaceholder) continue;

    const resolvedHome = homePlaceholder
      ? (resolveGroupRankPlaceholder(homePlaceholder, groups) ??
        resolveKnockoutPlaceholder(homePlaceholder, parsedMatches))
      : null;
    const resolvedAway = awayPlaceholder
      ? (resolveGroupRankPlaceholder(awayPlaceholder, groups) ??
        resolveKnockoutPlaceholder(awayPlaceholder, parsedMatches))
      : null;

    if (!resolvedHome && !resolvedAway) continue;

    const nextHomeTeamId = resolvedHome ?? row.home_team_id;
    const nextAwayTeamId = resolvedAway ?? row.away_team_id;
    const nextMeta = { ...meta };
    if (resolvedHome && homePlaceholder) {
      nextMeta.resolvedHomePlaceholder = homePlaceholder;
      nextMeta.homePlaceholder = null;
    }
    if (resolvedAway && awayPlaceholder) {
      nextMeta.resolvedAwayPlaceholder = awayPlaceholder;
      nextMeta.awayPlaceholder = null;
    }

    await pool.query(
      "UPDATE matches SET home_team_id = ?, away_team_id = ?, metadata = ? WHERE match_id = ?",
      [nextHomeTeamId, nextAwayTeamId, JSON.stringify(nextMeta), row.match_id]
    );

    if (resolvedHome) {
      await pool.query(
        "DELETE FROM match_roster_players WHERE match_id = ? AND team_side = 'HOME' AND team_id <> ?",
        [row.match_id, resolvedHome]
      );
      await carryOverTeamRosterIfEmpty(pool, tournamentId, row.match_id, "HOME", resolvedHome);
    }
    if (resolvedAway) {
      await pool.query(
        "DELETE FROM match_roster_players WHERE match_id = ? AND team_side = 'AWAY' AND team_id <> ?",
        [row.match_id, resolvedAway]
      );
      await carryOverTeamRosterIfEmpty(pool, tournamentId, row.match_id, "AWAY", resolvedAway);
    }

    updatedMatchIds.push(row.match_id);
  }

  return { updatedMatchIds };
}

export async function carryOverTeamRosterIfEmpty(
  pool: Pool,
  tournamentId: string,
  targetMatchId: string,
  teamSide: "HOME" | "AWAY",
  teamId: string
): Promise<number> {
  const [existingRows] = await pool.query<Array<RowDataPacket & { cnt: number }>>(
    "SELECT COUNT(*) AS cnt FROM match_roster_players WHERE match_id = ? AND team_side = ?",
    [targetMatchId, teamSide]
  );
  if ((existingRows[0]?.cnt ?? 0) > 0) return 0;

  const [sourceMatchRows] = await pool.query<Array<RowDataPacket & { match_id: string }>>(
    `
    SELECT mrp.match_id
    FROM match_roster_players mrp
    INNER JOIN matches m ON m.match_id = mrp.match_id
    WHERE m.tournament_id = ?
      AND mrp.team_id = ?
      AND mrp.match_id <> ?
      AND mrp.roster_status <> 'INACTIVE'
    ORDER BY m.scheduled_at DESC, m.created_at DESC
    LIMIT 1
    `,
    [tournamentId, teamId, targetMatchId]
  );
  const sourceMatchId = sourceMatchRows[0]?.match_id;
  if (!sourceMatchId) return 0;

  const [sourcePlayers] = await pool.query<RowDataPacket[]>(
    `
    SELECT player_id, display_name_snapshot, jersey_number_snapshot, position, roster_status, is_starter, is_captain
    FROM match_roster_players
    WHERE match_id = ? AND team_id = ? AND roster_status <> 'INACTIVE'
    `,
    [sourceMatchId, teamId]
  );

  for (const player of sourcePlayers) {
    await pool.query(
      `
      INSERT INTO match_roster_players
        (roster_player_id, match_id, team_side, team_id, player_id, display_name_snapshot, jersey_number_snapshot, position, roster_status, is_starter, is_captain)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `,
      [
        randomUUID(),
        targetMatchId,
        teamSide,
        teamId,
        player.player_id,
        player.display_name_snapshot,
        player.jersey_number_snapshot,
        player.position,
        player.roster_status || "ACTIVE",
        player.is_starter ? 1 : 0,
        player.is_captain ? 1 : 0
      ]
    );
  }

  return sourcePlayers.length;
}

export async function syncTournamentPlayoffAssignmentsForMatch(
  pool: Pool,
  matchId: string
): Promise<{ updatedMatchIds: string[] }> {
  const [rows] = await pool.query<Array<RowDataPacket & { tournament_id: string | null }>>(
    "SELECT tournament_id FROM matches WHERE match_id = ? LIMIT 1",
    [matchId]
  );
  const tournamentId = rows[0]?.tournament_id;
  if (!tournamentId) return { updatedMatchIds: [] };
  return syncTournamentPlayoffAssignments(pool, tournamentId);
}
