import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildApiApp } from "../../apps/api/src/app";

const tournamentId = "22222222-2222-4222-8222-222222222222";
const matchId = "33333333-3333-4333-8333-333333333333";
const secondMatchId = "44444444-4444-4444-8444-444444444444";
const homeTeamId = "55555555-5555-4555-8555-555555555555";
const awayTeamId = "66666666-6666-4666-8666-666666666666";
const thirdTeamId = "77777777-7777-4777-8777-777777777777";

function createPairingTestPool(options: {
  matchStatus?: string;
  eventCount?: number;
  metadata?: Record<string, unknown>;
  secondMatchStatus?: string;
} = {}) {
  const calls: Array<{ sql: string; params: unknown[] }> = [];
  const auditInserts: Array<{ sql: string; params: unknown[] }> = [];
  const state = {
    status: options.matchStatus ?? "SCHEDULED",
    scheduledAt: "2026-07-03T10:00:00.000Z" as string | null,
    matchCode: "Round 1" as string | null,
    venueName: "Main Gym" as string | null,
    homeTeamId,
    awayTeamId,
    metadata: options.metadata ?? { courtId: null, courtLabel: "Court A", venueId: null }
  };

  const query = vi.fn(async (sql: string, params: unknown[] = []) => {
    calls.push({ sql, params });

    if (sql.includes("INSERT INTO audit_logs")) {
      auditInserts.push({ sql, params });
      return [{ affectedRows: 1 }];
    }

    if (sql.includes("INSERT IGNORE INTO users")) {
      return [{ affectedRows: 1 }];
    }

    if (sql.includes("FROM matches WHERE match_id = ? LIMIT 1")) {
      return [[{
        match_id: matchId,
        tournament_id: tournamentId,
        home_team_id: state.homeTeamId,
        away_team_id: state.awayTeamId,
        match_code: state.matchCode,
        status: state.status,
        scheduled_at: state.scheduledAt,
        venue_name: state.venueName,
        metadata: JSON.stringify(state.metadata)
      }]];
    }

    if (sql.includes("SELECT COUNT(*) AS event_count FROM match_events")) {
      return [[{ event_count: options.eventCount ?? 0 }]];
    }

    if (sql.includes("UPDATE matches SET home_team_id")) {
      state.homeTeamId = params[0] as string;
      state.awayTeamId = params[1] as string;
      state.matchCode = params[2] as string | null;
      state.status = params[3] as string;
      state.scheduledAt = params[4] instanceof Date ? params[4].toISOString() : (params[4] as string | null);
      state.venueName = params[5] as string | null;
      state.metadata = JSON.parse(params[6] as string) as Record<string, unknown>;
      return [{ affectedRows: 1 }];
    }

    if (sql.includes("UPDATE matches SET status = ?, scheduled_at = ?, metadata = ?")) {
      state.status = params[0] as string;
      state.scheduledAt = params[1] instanceof Date ? params[1].toISOString() : (params[1] as string | null);
      state.metadata = JSON.parse(params[2] as string) as Record<string, unknown>;
      return [{ affectedRows: 1 }];
    }

    if (sql.includes("UPDATE matches SET status = 'CANCELLED', metadata = ?")) {
      state.status = "CANCELLED";
      state.metadata = JSON.parse(params[0] as string) as Record<string, unknown>;
      return [{ affectedRows: 1 }];
    }

    if (sql.includes("SELECT COUNT(*) AS tournament_exists")) {
      return [[{ tournament_exists: 1 }]];
    }

    if (sql.includes("FROM tournaments t")) {
      return [[{
        tournament_id: tournamentId,
        name: "RM-09 Cup",
        status: "ACTIVE",
        match_count: 2,
        live_match_count: 0,
        finished_match_count: 0
      }]];
    }

    if (sql.includes("FROM matches m") && sql.includes("WHERE m.tournament_id = ?")) {
      return [[
        {
          match_id: matchId,
          tournament_id: tournamentId,
          tournament_name: "RM-09 Cup",
          stage_name: null,
          group_name: null,
          round_label: state.matchCode,
          court_id: null,
          court_label: (state.metadata.courtLabel as string | null) ?? "Court A",
          venue_label: state.venueName,
          scheduled_at: state.scheduledAt,
          home_team_id: state.homeTeamId,
          home_team_name: "Bangkok Home",
          away_team_id: state.awayTeamId,
          away_team_name: "Chiang Mai Away",
          match_status: state.status,
          match_metadata: JSON.stringify(state.metadata),
          projection_data: null,
          last_event_seq: 0
        },
        {
          match_id: secondMatchId,
          tournament_id: tournamentId,
          tournament_name: "RM-09 Cup",
          stage_name: null,
          group_name: null,
          round_label: "Round 2",
          court_id: null,
          court_label: "Court B",
          venue_label: "Main Gym",
          scheduled_at: "2026-07-03T10:00:00.000Z",
          home_team_id: homeTeamId,
          home_team_name: "Bangkok Home",
          away_team_id: thirdTeamId,
          away_team_name: "Phuket Sharks",
          match_status: options.secondMatchStatus ?? "SCHEDULED",
          match_metadata: JSON.stringify({ courtLabel: "Court B" }),
          projection_data: null,
          last_event_seq: 0
        }
      ]];
    }

    if (sql.includes("FROM matches WHERE match_id IN (?)")) {
      return [[
        { match_id: matchId, rule_profile_id: "FIBA_2024" },
        { match_id: secondMatchId, rule_profile_id: "FIBA_2024" }
      ]];
    }

    if (sql.includes("FROM match_events") && sql.includes("MATCH_ROSTER_BASELINE_IMPORTED")) {
      return [[]];
    }

    if (sql.includes("FROM match_officials") || sql.includes("FROM match_roster_players") || sql.includes("FROM match_roster_confirmations")) {
      return [[]];
    }

    return [[]];
  });

  return { pool: { query } as never, calls, auditInserts, state };
}

describe("RM-09-P1 guarded pairing edit, postpone, cancel & team-conflict APIs", () => {
  const apps: Array<ReturnType<typeof buildApiApp>> = [];

  beforeEach(() => {
    process.env.AUTH_TEST_DISABLE_CSRF = "true";
  });

  afterEach(async () => {
    delete process.env.AUTH_TEST_DISABLE_CSRF;
    while (apps.length > 0) {
      await apps.pop()?.close();
    }
  });

  it("detects TEAM_TIME_CONFLICT when the same team is double-booked at the same time on different courts", async () => {
    const { pool } = createPairingTestPool();
    const app = buildApiApp({ pool });
    apps.push(app);

    const response = await app.inject({
      method: "GET",
      url: `/api/v1/tournaments/${tournamentId}/schedule`,
      headers: { "x-dev-user-role": "ADMIN" }
    });

    expect(response.statusCode).toBe(200);
    const body = response.json();
    const first = body.data.matches.find((m: { matchId: string }) => m.matchId === matchId);
    expect(first.conflicts).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          type: "TEAM_TIME_CONFLICT",
          conflictingMatchId: secondMatchId
        })
      ])
    );
  });

  it("ignores CANCELLED matches when deriving schedule conflicts", async () => {
    const { pool } = createPairingTestPool({ secondMatchStatus: "CANCELLED" });
    const app = buildApiApp({ pool });
    apps.push(app);

    const response = await app.inject({
      method: "GET",
      url: `/api/v1/tournaments/${tournamentId}/schedule`,
      headers: { "x-dev-user-role": "ADMIN" }
    });

    expect(response.statusCode).toBe(200);
    const first = response.json().data.matches.find((m: { matchId: string }) => m.matchId === matchId);
    expect(first.conflicts).toEqual([]);
  });

  it("allows ADMIN to update schedule and writes MATCH_SCHEDULE_UPDATED audit log while denying SCORER", async () => {
    const { pool, auditInserts } = createPairingTestPool();
    const app = buildApiApp({ pool });
    apps.push(app);

    const denied = await app.inject({
      method: "PATCH",
      url: `/api/v1/matches/${matchId}/schedule`,
      headers: { "x-dev-user-role": "SCORER" },
      payload: { roundLabel: "Quarterfinal 1" }
    });
    expect(denied.statusCode).toBe(403);

    const ok = await app.inject({
      method: "PATCH",
      url: `/api/v1/matches/${matchId}/schedule`,
      headers: { "x-dev-user-role": "ADMIN" },
      payload: {
        scheduledAt: "2026-07-03T12:00:00.000Z",
        roundLabel: "Quarterfinal 1",
        reason: "Adjusted for TV broadcast"
      }
    });
    expect(ok.statusCode).toBe(200);
    expect(ok.json().data.scheduleMatch.roundLabel).toBe("Quarterfinal 1");
    expect(auditInserts.some((entry) => entry.params.includes("MATCH_SCHEDULE_UPDATED"))).toBe(true);
  });

  it("blocks team changes once a match has recorded events", async () => {
    const { pool } = createPairingTestPool({ eventCount: 3 });
    const app = buildApiApp({ pool });
    apps.push(app);

    const response = await app.inject({
      method: "PATCH",
      url: `/api/v1/matches/${matchId}/schedule`,
      headers: { "x-dev-user-role": "ADMIN" },
      payload: { awayTeamId: thirdTeamId }
    });

    expect(response.statusCode).toBe(409);
    expect(response.json().error.message).toContain("recorded events");
  });

  it("postpones a scheduled match with mandatory reason, projects POSTPONED, and writes audit log", async () => {
    const { pool, auditInserts } = createPairingTestPool();
    const app = buildApiApp({ pool });
    apps.push(app);

    const missingReason = await app.inject({
      method: "POST",
      url: `/api/v1/matches/${matchId}/postpone`,
      headers: { "x-dev-user-role": "ADMIN" },
      payload: { reason: "x" }
    });
    expect(missingReason.statusCode).toBe(400);

    const ok = await app.inject({
      method: "POST",
      url: `/api/v1/matches/${matchId}/postpone`,
      headers: { "x-dev-user-role": "ADMIN" },
      payload: { scheduledAt: null, reason: "Court roof leak" }
    });
    expect(ok.statusCode).toBe(200);
    expect(ok.json().data.scheduleMatch.status).toBe("POSTPONED");
    expect(auditInserts.some((entry) => entry.params.includes("MATCH_POSTPONED"))).toBe(true);
  });

  it("cancels a scheduled match with mandatory reason and rejects cancelling a match with events", async () => {
    const { pool, auditInserts } = createPairingTestPool();
    const app = buildApiApp({ pool });
    apps.push(app);

    const ok = await app.inject({
      method: "POST",
      url: `/api/v1/matches/${matchId}/cancel`,
      headers: { "x-dev-user-role": "ADMIN" },
      payload: { reason: "Team withdrew before tip-off" }
    });
    expect(ok.statusCode).toBe(200);
    expect(ok.json().data.scheduleMatch.status).toBe("CANCELLED");
    expect(auditInserts.some((entry) => entry.params.includes("MATCH_CANCELLED"))).toBe(true);

    const withEvents = createPairingTestPool({ eventCount: 2 });
    const app2 = buildApiApp({ pool: withEvents.pool });
    apps.push(app2);
    const blocked = await app2.inject({
      method: "POST",
      url: `/api/v1/matches/${matchId}/cancel`,
      headers: { "x-dev-user-role": "ADMIN" },
      payload: { reason: "Attempt cancel after tip-off" }
    });
    expect(blocked.statusCode).toBe(409);
  });
});
