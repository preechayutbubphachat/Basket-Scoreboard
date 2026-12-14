import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildApiApp } from "../../apps/api/src/app";

const matchId = "11111111-1111-4111-8111-111111111111";

function createRm11SummaryPool(options: { status?: string } = {}) {
  const status = options.status ?? "FINAL";
  const events = [
    {
      event_id: "ev-q1-start",
      match_id: matchId,
      seq_no: 1,
      event_type: "PERIOD_STARTED",
      payload: JSON.stringify({ periodNumber: 1 }),
      occurred_at: new Date("2026-07-01T10:00:00.000Z"),
      recorded_at: new Date("2026-07-01T10:00:00.000Z")
    },
    {
      event_id: "ev-q1-score-1",
      match_id: matchId,
      seq_no: 2,
      event_type: "SCORE_ADDED",
      payload: JSON.stringify({ teamSide: "HOME", points: 3, playerId: "p-home-1", playerNameSnapshot: "Narin" }),
      occurred_at: new Date("2026-07-01T10:01:00.000Z"),
      recorded_at: new Date("2026-07-01T10:01:00.000Z")
    },
    {
      event_id: "ev-q1-score-2",
      match_id: matchId,
      seq_no: 3,
      event_type: "SCORE_ADDED",
      payload: JSON.stringify({ teamSide: "AWAY", points: 2, playerId: "p-away-1", playerNameSnapshot: "Suda" }),
      occurred_at: new Date("2026-07-01T10:02:00.000Z"),
      recorded_at: new Date("2026-07-01T10:02:00.000Z")
    },
    {
      event_id: "ev-q1-foul",
      match_id: matchId,
      seq_no: 4,
      event_type: "PLAYER_FOUL_ADDED",
      payload: JSON.stringify({ teamSide: "HOME", playerId: "p-home-1" }),
      occurred_at: new Date("2026-07-01T10:03:00.000Z"),
      recorded_at: new Date("2026-07-01T10:03:00.000Z")
    },
    {
      event_id: "ev-q2-start",
      match_id: matchId,
      seq_no: 5,
      event_type: "PERIOD_STARTED",
      payload: JSON.stringify({ periodNumber: 2 }),
      occurred_at: new Date("2026-07-01T10:15:00.000Z"),
      recorded_at: new Date("2026-07-01T10:15:00.000Z")
    },
    {
      event_id: "ev-q2-score",
      match_id: matchId,
      seq_no: 6,
      event_type: "SCORE_ADDED",
      payload: JSON.stringify({ teamSide: "HOME", points: 2, playerId: "p-home-1" }),
      occurred_at: new Date("2026-07-01T10:16:00.000Z"),
      recorded_at: new Date("2026-07-01T10:16:00.000Z")
    },
    {
      event_id: "ev-q1-correction",
      match_id: matchId,
      seq_no: 7,
      event_type: "SCORE_CORRECTED",
      payload: JSON.stringify({ teamSide: "HOME", targetEventId: "ev-q1-score-1", pointsDelta: -1, reason: "Foot on line" }),
      occurred_at: new Date("2026-07-01T10:17:00.000Z"),
      recorded_at: new Date("2026-07-01T10:17:00.000Z")
    }
  ];

  const query = vi.fn(async (sql: string) => {
    if (sql.includes("FROM matches m")) {
      return [[{
        match_id: matchId,
        match_status: status,
        projection_data: JSON.stringify({
          matchId,
          status,
          periodNumber: 2,
          periodType: "REGULATION",
          homeScore: 4,
          awayScore: 2,
          teamFouls: { home: 1, away: 0 },
          playerFouls: [],
          timeouts: { home: { used: 0, remaining: 5 }, away: { used: 0, remaining: 5 } },
          gameClockRemainingMs: 0,
          shotClockRemainingMs: 0,
          gameClock: { remainingMs: 0, running: false, lastStartedAt: null },
          shotClock: { remainingMs: 0, running: false, lastStartedAt: null },
          currentSeq: 7,
          projectionVersion: "scoreboard-v1"
        }),
        last_event_seq: 7,
        home_team_id: "home-team",
        home_team_name: "Bangkok Tigers",
        away_team_id: "away-team",
        away_team_name: "Chiang Mai Sharks",
        updated_at: new Date("2026-07-01T10:17:00.000Z")
      }]];
    }
    if (sql.includes("FROM match_events")) {
      return [events];
    }
    if (sql.includes("FROM match_roster_players")) {
      return [[]];
    }
    return [[]];
  });

  const connection = { query, release: vi.fn() };
  return { pool: { query, getConnection: vi.fn(async () => connection) } as never };
}

describe("RM-11-P1 period breakdown & public sanitized match summary", () => {
  const apps: Array<ReturnType<typeof buildApiApp>> = [];

  beforeEach(() => {
    vi.stubEnv("AUTH_TEST_PROVIDER", "server-owned");
  });

  afterEach(async () => {
    vi.unstubAllEnvs();
    while (apps.length > 0) {
      await apps.pop()?.close();
    }
  });

  it("derives periodBreakdown reflecting compensating corrections and outcome in protected summary", async () => {
    const { pool } = createRm11SummaryPool({ status: "FINAL" });
    const app = buildApiApp({ pool });
    apps.push(app);

    const response = await app.inject({
      method: "GET",
      url: `/api/v1/matches/${matchId}/summary`,
      headers: { "x-dev-user-role": "ADMIN" }
    });

    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.outcome).toBe("HOME_WIN");
    expect(body.periodBreakdown).toEqual([
      { periodNumber: 1, periodType: "REGULATION", label: "Q1", homePoints: 2, awayPoints: 2, homeFouls: 1, awayFouls: 0 },
      { periodNumber: 2, periodType: "REGULATION", label: "Q2", homePoints: 2, awayPoints: 0, homeFouls: 0, awayFouls: 0 }
    ]);
  });

  it("serves public sanitized summary only for FINAL/FINISHED matches and strips private/audit fields", async () => {
    const livePool = createRm11SummaryPool({ status: "LIVE" });
    const liveApp = buildApiApp({ pool: livePool.pool });
    apps.push(liveApp);
    const liveRes = await liveApp.inject({
      method: "GET",
      url: `/api/v1/public/matches/${matchId}/summary`
    });
    expect(liveRes.statusCode).toBe(404);

    const finalPool = createRm11SummaryPool({ status: "FINAL" });
    const finalApp = buildApiApp({ pool: finalPool.pool });
    apps.push(finalApp);
    const finalRes = await finalApp.inject({
      method: "GET",
      url: `/api/v1/public/matches/${matchId}/summary`
    });
    expect(finalRes.statusCode).toBe(200);
    const body = finalRes.json();
    expect(body).toMatchObject({
      matchId,
      status: "FINAL",
      outcome: "HOME_WIN",
      home: { teamName: "Bangkok Tigers", score: 4 },
      away: { teamName: "Chiang Mai Sharks", score: 2 }
    });
    expect(body.currentSeq).toBeUndefined();
    expect(body.events).toBeUndefined();
    expect(body.home.players).toBeUndefined();
    expect(JSON.stringify(body)).not.toContain("p-home-1");
    expect(JSON.stringify(body)).not.toContain("Foot on line");
  });
});
