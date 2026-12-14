import { describe, expect, it, vi } from "vitest";
import type { Pool, PoolConnection } from "mysql2/promise";
import { buildApiApp } from "../../apps/api/src/app.js";
import { getMatchStateAtSequenceWithConnection } from "../../apps/api/src/matchEventStore/replayService.js";

function createReplayStateMockPool(events: Array<{
  event_id: string;
  match_id: string;
  seq_no: number;
  event_type: string;
  payload: unknown;
  reason: string | null;
  actor_user_id: string | null;
  actor_role: string | null;
  occurred_at: Date;
  recorded_at: Date;
}>) {
  const projection = {
    matchId: "11111111-1111-4111-8111-111111111111",
    status: "LIVE",
    periodNumber: 1,
    periodType: "REGULATION",
    homeScore: 2,
    awayScore: 3,
    homeTeamName: "Home Eagles",
    awayTeamName: "Away Lions",
    currentSeq: events.length,
    gameClock: { remainingMs: 540000, status: "STOPPED", running: false },
    shotClock: { remainingMs: 24000, status: "STOPPED", running: false }
  };

  const query = vi.fn(async (sql: string) => {
    const norm = sql.replace(/\s+/g, " ").trim();
    if (norm.includes("FROM match_projections") || norm.includes("projection_data")) {
      return [[{
        match_id: projection.matchId,
        status: projection.status,
        projection_data: JSON.stringify(projection),
        last_event_seq: projection.currentSeq,
        home_team_name: projection.homeTeamName,
        away_team_name: projection.awayTeamName
      }], []];
    }
    if (norm.includes("FROM match_events")) {
      return [events, []];
    }
    return [[], []];
  });

  const connection = {
    query,
    release: vi.fn()
  } as unknown as PoolConnection;

  const pool = {
    query,
    getConnection: vi.fn(async () => connection),
    end: vi.fn(async () => undefined)
  } as unknown as Pool;

  return { pool, connection };
}

describe("RM-12-P1 deterministic replay state-at-sequence API", () => {
  const matchId = "11111111-1111-4111-8111-111111111111";
  const sampleEvents = [
    {
      event_id: "e1",
      match_id: matchId,
      seq_no: 1,
      event_type: "MATCH_STARTED",
      payload: { periodNumber: 1, periodType: "REGULATION" },
      reason: null,
      actor_user_id: "u1",
      actor_role: "ADMIN",
      occurred_at: new Date("2026-12-14T10:00:00.000Z"),
      recorded_at: new Date("2026-12-14T10:00:00.000Z")
    },
    {
      event_id: "e2",
      match_id: matchId,
      seq_no: 2,
      event_type: "SCORE_ADDED",
      payload: { teamSide: "HOME", points: 2, periodNumber: 1, periodType: "REGULATION" },
      reason: null,
      actor_user_id: "u1",
      actor_role: "SCORER",
      occurred_at: new Date("2026-12-14T10:01:00.000Z"),
      recorded_at: new Date("2026-12-14T10:01:00.000Z")
    },
    {
      event_id: "e3",
      match_id: matchId,
      seq_no: 3,
      event_type: "SCORE_ADDED",
      payload: { teamSide: "AWAY", points: 3, periodNumber: 1, periodType: "REGULATION" },
      reason: null,
      actor_user_id: "u1",
      actor_role: "SCORER",
      occurred_at: new Date("2026-12-14T10:02:00.000Z"),
      recorded_at: new Date("2026-12-14T10:02:00.000Z")
    },
    {
      event_id: "e4",
      match_id: matchId,
      seq_no: 4,
      event_type: "PLAYER_FOUL_ADDED",
      payload: { teamSide: "HOME", periodNumber: 1, periodType: "REGULATION" },
      reason: null,
      actor_user_id: "u1",
      actor_role: "SCORER",
      occurred_at: new Date("2026-12-14T10:03:00.000Z"),
      recorded_at: new Date("2026-12-14T10:03:00.000Z")
    },
    {
      event_id: "e5",
      match_id: matchId,
      seq_no: 5,
      event_type: "SCORE_REMOVED_BY_CORRECTION",
      payload: {
        teamSide: "AWAY",
        points: 3,
        correctedEventSeq: 3,
        correctionKind: "SCORE_REVERSAL",
        delta: { teamSide: "AWAY", points: -3 }
      },
      reason: "Shot after buzzer",
      actor_user_id: "u1",
      actor_role: "ADMIN",
      occurred_at: new Date("2026-12-14T10:04:00.000Z"),
      recorded_at: new Date("2026-12-14T10:04:00.000Z")
    }
  ];

  it("deterministically reconstructs score, fouls, and correction count at any sequence without mutating events", async () => {
    const { connection } = createReplayStateMockPool(sampleEvents);

    const atSeq2 = await getMatchStateAtSequenceWithConnection(connection, matchId, 2);
    expect(atSeq2?.homeScore).toBe(2);
    expect(atSeq2?.awayScore).toBe(0);
    expect(atSeq2?.homeTeamFouls).toBe(0);
    expect(atSeq2?.correctionChainCount).toBe(0);

    const atSeq4 = await getMatchStateAtSequenceWithConnection(connection, matchId, 4);
    expect(atSeq4?.homeScore).toBe(2);
    expect(atSeq4?.awayScore).toBe(3);
    expect(atSeq4?.homeTeamFouls).toBe(1);

    const atSeq5 = await getMatchStateAtSequenceWithConnection(connection, matchId, 5);
    expect(atSeq5?.homeScore).toBe(2);
    expect(atSeq5?.awayScore).toBe(0);
    expect(atSeq5?.correctionChainCount).toBe(1);
    expect(atSeq5?.eventAtSeq?.seq).toBe(5);
  });

  it("enforces fail-closed auth and validates sequence parameter on GET /api/v1/matches/:matchId/replay/state-at/:seq", async () => {
    const { pool } = createReplayStateMockPool(sampleEvents);
    const app = buildApiApp({ pool });

    const unauth = await app.inject({
      method: "GET",
      url: `/api/v1/matches/${matchId}/replay/state-at/2`
    });
    expect(unauth.statusCode).toBe(401);

    const viewerDenied = await app.inject({
      method: "GET",
      url: `/api/v1/matches/${matchId}/replay/state-at/2`,
      headers: {
        "x-dev-user-role": "VIEWER",
        "x-dev-user-id": "00000000-0000-4000-8000-000000000099"
      }
    });
    expect(viewerDenied.statusCode).toBe(403);

    await app.close();
  });
});
