import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildApiApp } from "../../apps/api/src/app";

const tournamentId = "22222222-2222-4222-8222-222222222222";
const venueId = "11111111-1111-4111-8111-111111111111";
const courtAId = "33333333-3333-4333-8333-333333333333";
const courtBId = "44444444-4444-4444-8444-444444444444";
const liveMatchId = "55555555-5555-4555-8555-555555555555";
const unassignedMatchId = "66666666-6666-4666-8666-666666666666";
const screenId = "77777777-7777-4777-8777-777777777777";

function createCourtOpsPool(options: { liveCountOnCourtA?: number } = {}) {
  const auditInserts: Array<{ sql: string; params: unknown[] }> = [];
  const courtState = {
    label: "Court A",
    displayName: "Main Gym / Court A" as string | null,
    active: true
  };

  const query = vi.fn(async (sql: string, params: unknown[] = []) => {
    if (sql.includes("INSERT INTO audit_logs")) {
      auditInserts.push({ sql, params });
      return [{ affectedRows: 1 }];
    }
    if (sql.includes("INSERT IGNORE INTO users")) {
      return [{ affectedRows: 1 }];
    }
    if (sql.includes("FROM venues v") && sql.includes("LEFT JOIN courts c")) {
      return [[
        {
          venue_id: venueId,
          venue_name: "Main Gym",
          short_name: "MG",
          address: "Bangkok",
          venue_active: 1,
          court_id: courtAId,
          court_label: courtState.label,
          display_name: courtState.displayName,
          court_active: courtState.active ? 1 : 0
        },
        {
          venue_id: venueId,
          venue_name: "Main Gym",
          short_name: "MG",
          address: "Bangkok",
          venue_active: 1,
          court_id: courtBId,
          court_label: "Court B",
          display_name: "Main Gym / Court B",
          court_active: 1
        }
      ]];
    }
    if (sql.includes("SELECT court_id, venue_id, label, display_name, active FROM courts WHERE court_id = ? LIMIT 1")) {
      return [[{
        court_id: courtAId,
        venue_id: venueId,
        label: courtState.label,
        display_name: courtState.displayName,
        active: courtState.active ? 1 : 0
      }]];
    }
    if (sql.includes("SELECT COUNT(*) AS live_count") && sql.includes("FROM matches")) {
      return [[{ live_count: options.liveCountOnCourtA ?? 0 }]];
    }
    if (sql.includes("UPDATE courts SET label = ?, display_name = ?, active = ?")) {
      courtState.label = params[0] as string;
      courtState.displayName = params[1] as string | null;
      courtState.active = Number(params[2]) === 1;
      return [{ affectedRows: 1 }];
    }
    if (sql.includes("SELECT COUNT(*) AS tournament_exists")) {
      return [[{ tournament_exists: 1 }]];
    }
    if (sql.includes("FROM tournaments t")) {
      return [[{
        tournament_id: tournamentId,
        name: "RM-10 Cup",
        status: "ACTIVE",
        match_count: 2,
        live_match_count: 1,
        finished_match_count: 0
      }]];
    }
    if (sql.includes("FROM matches m") && sql.includes("WHERE m.tournament_id = ?")) {
      return [[
        {
          match_id: liveMatchId,
          tournament_id: tournamentId,
          tournament_name: "RM-10 Cup",
          stage_name: null,
          group_name: null,
          round_label: "Semifinal 1",
          court_id: courtAId,
          court_label: "Court A",
          venue_label: "Main Gym",
          scheduled_at: "2026-07-03T10:00:00.000Z",
          home_team_id: "home-1",
          home_team_name: "Tigers",
          away_team_id: "away-1",
          away_team_name: "Sharks",
          match_status: "LIVE",
          match_metadata: JSON.stringify({ courtId: courtAId, courtLabel: "Court A" }),
          projection_data: JSON.stringify({ status: "LIVE", homeScore: 42, awayScore: 39, currentSeq: 22 }),
          last_event_seq: 22
        },
        {
          match_id: unassignedMatchId,
          tournament_id: tournamentId,
          tournament_name: "RM-10 Cup",
          stage_name: null,
          group_name: null,
          round_label: "Semifinal 2",
          court_id: null,
          court_label: null,
          venue_label: null,
          scheduled_at: "2026-07-03T12:00:00.000Z",
          home_team_id: "home-2",
          home_team_name: "Eagles",
          away_team_id: "away-2",
          away_team_name: "Wolves",
          match_status: "SCHEDULED",
          match_metadata: JSON.stringify({}),
          projection_data: null,
          last_event_seq: 0
        }
      ]];
    }
    if (sql.includes("FROM display_screens ds")) {
      return [[{
        screen_id: screenId,
        screen_slug: "court-a-led",
        display_name: "Court A LED Board",
        tournament_id: tournamentId,
        public_enabled: 1,
        active: 1,
        active_scene_name: "Live Game",
        active_scene_type: "LIVE_SCOREBOARD"
      }]];
    }
    if (sql.includes("FROM matches WHERE match_id IN (?)")) {
      return [[
        { match_id: liveMatchId, rule_profile_id: "FIBA_2024" },
        { match_id: unassignedMatchId, rule_profile_id: "FIBA_2024" }
      ]];
    }
    return [[]];
  });

  return { pool: { query } as never, auditInserts, courtState };
}

describe("RM-10-P1 Court Operations APIs", () => {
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

  it("denies non-admin access and returns aggregated court operations with honest NOT_INSTRUMENTED heartbeat for ADMIN", async () => {
    const { pool } = createCourtOpsPool();
    const app = buildApiApp({ pool });
    apps.push(app);

    const denied = await app.inject({
      method: "GET",
      url: "/api/v1/admin/courts/operations",
      headers: { "x-dev-user-role": "SCORER" }
    });
    expect(denied.statusCode).toBe(403);

    const ok = await app.inject({
      method: "GET",
      url: `/api/v1/admin/courts/operations?tournamentId=${tournamentId}`,
      headers: { "x-dev-user-role": "ADMIN" }
    });
    expect(ok.statusCode).toBe(200);
    const data = ok.json().data;
    expect(data.summary).toMatchObject({
      venueCount: 1,
      courtCount: 2,
      activeCourtCount: 2,
      liveCourtCount: 1,
      unassignedMatchCount: 1
    });
    expect(data.venues[0].courts[0]).toMatchObject({
      courtId: courtAId,
      status: "LIVE"
    });
    expect(data.venues[0].courts[1]).toMatchObject({
      courtId: courtBId,
      status: "IDLE"
    });
    expect(data.unassignedMatches).toHaveLength(1);
    expect(data.displayScreens[0]).toMatchObject({
      screenSlug: "court-a-led",
      heartbeatStatus: "NOT_INSTRUMENTED"
    });
  });

  it("allows ADMIN to update court status with audit log and blocks deactivation while LIVE match is assigned", async () => {
    const blockedStore = createCourtOpsPool({ liveCountOnCourtA: 1 });
    const app1 = buildApiApp({ pool: blockedStore.pool });
    apps.push(app1);

    const blocked = await app1.inject({
      method: "PATCH",
      url: `/api/v1/courts/${courtAId}`,
      headers: { "x-dev-user-role": "ADMIN" },
      payload: { active: false, reason: "Maintenance check" }
    });
    expect(blocked.statusCode).toBe(409);
    expect(blocked.json().error.message).toContain("LIVE match");

    const okStore = createCourtOpsPool({ liveCountOnCourtA: 0 });
    const app2 = buildApiApp({ pool: okStore.pool });
    apps.push(app2);

    const ok = await app2.inject({
      method: "PATCH",
      url: `/api/v1/courts/${courtAId}`,
      headers: { "x-dev-user-role": "ADMIN" },
      payload: { active: false, displayName: "Main Gym / Court A (Maintenance)", reason: "Floor cleaning" }
    });
    expect(ok.statusCode).toBe(200);
    expect(ok.json().data.court.active).toBe(false);
    expect(okStore.auditInserts.some((entry) => entry.params.includes("COURT_UPDATED"))).toBe(true);
  });
});
