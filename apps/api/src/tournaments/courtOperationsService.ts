import type { Pool, RowDataPacket } from "mysql2/promise";
import type {
  CourtOperationsCourtItem,
  CourtOperationsDisplaySummary,
  CourtOperationsResponse,
  CourtOperationsVenueGroup,
  TournamentScheduleMatch
} from "@basket-scoreboard/api-contracts";
import { getTournamentSchedule, listTournamentSummaries } from "./tournamentScheduleService.js";
import { listVenuesWithCourts } from "./venueCourtService.js";

type DisplayScreenOpsRow = RowDataPacket & {
  screen_id: string;
  screen_slug: string;
  display_name: string;
  tournament_id: string | null;
  public_enabled: number | boolean;
  active: number | boolean;
  active_scene_name: string | null;
  active_scene_type: string | null;
};

export async function getCourtOperationsOverview(
  pool: Pool,
  options: { tournamentId?: string | null } = {}
): Promise<CourtOperationsResponse> {
  const tournamentId = options.tournamentId?.trim() || null;
  const venues = await listVenuesWithCourts(pool);

  let allMatches: TournamentScheduleMatch[] = [];
  if (tournamentId) {
    const schedule = await getTournamentSchedule(pool, tournamentId);
    allMatches = schedule?.matches ?? [];
  } else {
    const tournaments = await listTournamentSummaries(pool);
    const schedules = await Promise.all(
      tournaments.map((tournament) => getTournamentSchedule(pool, tournament.tournamentId))
    );
    allMatches = schedules.flatMap((schedule) => schedule?.matches ?? []);
  }

  const activeMatches = allMatches.filter(
    (match) => match.status !== "CANCELLED" && match.status !== "FINAL"
  );

  const matchesByCourtId = new Map<string, TournamentScheduleMatch[]>();
  const unassignedMatches: TournamentScheduleMatch[] = [];

  for (const match of activeMatches) {
    if (match.courtId) {
      matchesByCourtId.set(match.courtId, [...(matchesByCourtId.get(match.courtId) ?? []), match]);
    } else {
      unassignedMatches.push(match);
    }
  }

  let courtCount = 0;
  let activeCourtCount = 0;
  let liveCourtCount = 0;
  let totalConflicts = 0;

  const venueGroups: CourtOperationsVenueGroup[] = venues.map((venue) => {
    const courts: CourtOperationsCourtItem[] = venue.courts.map((court) => {
      courtCount += 1;
      if (court.active) {
        activeCourtCount += 1;
      }

      const courtMatches = (matchesByCourtId.get(court.courtId) ?? []).sort(compareScheduledMatches);
      const liveMatch = courtMatches.find((match) => isLiveMatchStatus(match.status)) ?? null;
      const upcomingMatches = courtMatches.filter((match) => match.matchId !== liveMatch?.matchId);
      const conflictCount = courtMatches.reduce((sum, match) => sum + (match.conflicts?.length ?? 0), 0);
      totalConflicts += conflictCount;

      const status: CourtOperationsCourtItem["status"] = !court.active
        ? "INACTIVE"
        : liveMatch
          ? "LIVE"
          : upcomingMatches.length > 0
            ? "SCHEDULED"
            : "IDLE";

      if (status === "LIVE") {
        liveCourtCount += 1;
      }

      return {
        courtId: court.courtId,
        venueId: venue.venueId,
        venueName: venue.name,
        label: court.label,
        displayName: court.displayName,
        active: court.active,
        status,
        liveMatch,
        upcomingMatches,
        conflictCount
      };
    });

    return {
      venueId: venue.venueId,
      name: venue.name,
      shortName: venue.shortName,
      address: venue.address,
      active: venue.active,
      courts
    };
  });

  const displayScreens = await listSanitizedDisplayScreens(pool, tournamentId);

  return {
    tournamentId,
    generatedAt: new Date().toISOString(),
    summary: {
      venueCount: venueGroups.length,
      courtCount,
      activeCourtCount,
      liveCourtCount,
      conflictCount: totalConflicts,
      unassignedMatchCount: unassignedMatches.length
    },
    venues: venueGroups,
    unassignedMatches: unassignedMatches.sort(compareScheduledMatches),
    displayScreens
  };
}

async function listSanitizedDisplayScreens(
  pool: Pool,
  tournamentId: string | null
): Promise<CourtOperationsDisplaySummary[]> {
  try {
    const whereClause = tournamentId ? "WHERE ds.tournament_id = ? OR ds.tournament_id IS NULL" : "";
    const params = tournamentId ? [tournamentId] : [];
    const [rows] = await pool.query<DisplayScreenOpsRow[]>(
      `SELECT
        ds.screen_id,
        ds.screen_slug,
        ds.display_name,
        ds.tournament_id,
        ds.public_enabled,
        ds.active,
        sc.scene_name AS active_scene_name,
        sc.scene_type AS active_scene_type
       FROM display_screens ds
       LEFT JOIN display_screen_active_scenes active_map ON active_map.screen_id = ds.screen_id
       LEFT JOIN display_scenes sc ON sc.scene_id = active_map.scene_id
       ${whereClause}
       ORDER BY ds.display_name ASC`,
      params
    );

    return rows.map((row) => ({
      screenId: row.screen_id,
      screenSlug: row.screen_slug,
      displayName: row.display_name,
      tournamentId: row.tournament_id,
      publicEnabled: Boolean(row.public_enabled),
      active: Boolean(row.active),
      activeSceneName: row.active_scene_name ?? null,
      activeSceneType: row.active_scene_type ?? null,
      heartbeatStatus: "NOT_INSTRUMENTED"
    }));
  } catch {
    return [];
  }
}

function isLiveMatchStatus(status: string) {
  return status === "LIVE" || status === "PERIOD_BREAK" || status === "TIMEOUT";
}

function compareScheduledMatches(left: TournamentScheduleMatch, right: TournamentScheduleMatch) {
  if (!left.scheduledAt && !right.scheduledAt) return left.matchId.localeCompare(right.matchId);
  if (!left.scheduledAt) return 1;
  if (!right.scheduledAt) return -1;
  return left.scheduledAt.localeCompare(right.scheduledAt);
}
