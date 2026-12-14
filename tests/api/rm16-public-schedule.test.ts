import { describe, expect, it } from "vitest";
import { buildApiApp } from "../../apps/api/src/app";

const tournamentId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

function createRm16PublicSchedulePool() {
  const tournamentRows = [
    {
      tournament_id: tournamentId,
      name: "Bangkok Open 2026",
      status: "ACTIVE",
      match_count: 5,
      live_match_count: 1,
      finished_match_count: 1
    }
  ];

  const scheduleRows = [
    {
      match_id: "11111111-1111-4111-8111-111111111111",
      tournament_id: tournamentId,
      tournament_name: "Bangkok Open 2026",
      stage_name: "Group Stage",
      group_name: "Group A",
      round_label: "R1-G1",
      court_id: "court-a",
      court_label: "Court A",
      venue_label: "Main Arena",
      scheduled_at: "2026-12-14T10:00:00.000Z",
      home_team_id: "team-1",
      home_team_name: "Bangkok Lions",
      away_team_id: "team-2",
      away_team_name: "Chiang Mai Tigers",
      match_status: "LIVE",
      match_metadata: null,
      projection_data: JSON.stringify({
        status: "LIVE",
        homeScore: 44,
        awayScore: 39,
        periodNumber: 3,
        periodType: "REGULATION",
        currentSeq: 57
      }),
      last_event_seq: 57
    },
    {
      match_id: "22222222-2222-4222-8222-222222222222",
      tournament_id: tournamentId,
      tournament_name: "Bangkok Open 2026",
      stage_name: null,
      group_name: null,
      round_label: "R1-G2",
      court_id: null,
      court_label: null,
      venue_label: null,
      scheduled_at: null,
      home_team_id: "team-3",
      home_team_name: "Phuket Sharks",
      away_team_id: "team-4",
      away_team_name: "Korat Eagles",
      match_status: "SCHEDULED",
      match_metadata: null,
      projection_data: null,
      last_event_seq: null
    },
    {
      match_id: "33333333-3333-4333-8333-333333333333",
      tournament_id: tournamentId,
      tournament_name: "Bangkok Open 2026",
      stage_name: "Finals",
      group_name: null,
      round_label: "FINAL",
      court_id: "court-b",
      court_label: "Court B",
      venue_label: "Main Arena",
      scheduled_at: "2026-12-14T08:00:00.000Z",
      home_team_id: "team-1",
      home_team_name: "Bangkok Lions",
      away_team_id: "team-3",
      away_team_name: "Phuket Sharks",
      match_status: "FINAL",
      match_metadata: null,
      projection_data: JSON.stringify({
        status: "FINAL",
        homeScore: 81,
        awayScore: 76,
        currentSeq: 142
      }),
      last_event_seq: 142
    },
    // Defense-in-depth rows that must NEVER leak to public schedule
    {
      match_id: "44444444-4444-4444-8444-444444444444",
      tournament_id: tournamentId,
      tournament_name: "Bangkok Open 2026",
      stage_name: null,
      group_name: null,
      round_label: "DRAFT-1",
      court_id: null,
      court_label: null,
      venue_label: null,
      scheduled_at: null,
      home_team_id: "team-1",
      home_team_name: "Secret Draft Home",
      away_team_id: "team-2",
      away_team_name: "Secret Draft Away",
      match_status: "DRAFT",
      match_metadata: null,
      projection_data: null,
      last_event_seq: null
    },
    {
      match_id: "55555555-5555-4555-8555-555555555555",
      tournament_id: tournamentId,
      tournament_name: "Bangkok Open 2026",
      stage_name: null,
      group_name: null,
      round_label: "CANC-1",
      court_id: null,
      court_label: null,
      venue_label: null,
      scheduled_at: null,
      home_team_id: "team-3",
      home_team_name: "Cancelled Home",
      away_team_id: "team-4",
      away_team_name: "Cancelled Away",
      match_status: "CANCELLED",
      match_metadata: null,
      projection_data: null,
      last_event_seq: null
    }
  ];

  return {
    async query(sql: string, params: unknown[] = []) {
      if (sql.includes("COUNT(*) AS tournament_exists")) {
        return [[{ tournament_exists: params[0] === tournamentId ? 1 : 0 }], []];
      }
      if (sql.includes("FROM tournaments t") && sql.includes("match_count")) {
        return [tournamentRows, []];
      }
      if (sql.includes("FROM matches m") && sql.includes("projection_data")) {
        return [params[0] === tournamentId ? scheduleRows : [], []];
      }
      if (sql.includes("SELECT match_id, rule_profile_id FROM matches")) {
        return [[], []];
      }
      return [[], []];
    }
  };
}

describe("RM-16 Public Schedule Dashboard API", () => {
  it("excludes DRAFT/CANCELLED rows, strips currentSeq, and returns publicScheduleMeta", async () => {
    const app = buildApiApp({ pool: createRm16PublicSchedulePool() as never });
    try {
      const res = await app.inject({
        method: "GET",
        url: `/api/v1/public/tournaments/${tournamentId}/schedule`
      });

      expect(res.statusCode).toBe(200);
      const body = res.json<{
        ok: boolean;
        data: {
          matches: Array<Record<string, unknown>>;
          publicScheduleMeta: {
            totalMatches: number;
            filteredMatches: number;
            availableCourts: string[];
          };
        };
      }>();

      expect(body.ok).toBe(true);
      expect(body.data.matches).toHaveLength(3);
      expect(body.data.publicScheduleMeta.totalMatches).toBe(3);
      expect(body.data.publicScheduleMeta.filteredMatches).toBe(3);
      expect(body.data.publicScheduleMeta.availableCourts).toEqual(["Court A", "Court B"]);

      for (const m of body.data.matches) {
        expect(m).not.toHaveProperty("currentSeq");
        expect(m).not.toHaveProperty("conflicts");
        expect(m).not.toHaveProperty("operations");
        expect(m).not.toHaveProperty("readiness");
      }

      const rawJson = JSON.stringify(body);
      expect(rawJson).not.toContain("Secret Draft Home");
      expect(rawJson).not.toContain("Cancelled Home");
      expect(rawJson).not.toContain("currentSeq");
    } finally {
      await app.close();
    }
  });

  it("supports status, court, q, and limit filters and rejects invalid query params", async () => {
    const app = buildApiApp({ pool: createRm16PublicSchedulePool() as never });
    try {
      const liveRes = await app.inject({
        method: "GET",
        url: `/api/v1/public/tournaments/${tournamentId}/schedule?status=LIVE`
      });
      expect(liveRes.statusCode).toBe(200);
      expect(liveRes.json().data.matches).toHaveLength(1);
      expect(liveRes.json().data.matches[0].status).toBe("LIVE");

      const courtRes = await app.inject({
        method: "GET",
        url: `/api/v1/public/tournaments/${tournamentId}/schedule?court=Court%20B`
      });
      expect(courtRes.statusCode).toBe(200);
      expect(courtRes.json().data.matches).toHaveLength(1);
      expect(courtRes.json().data.matches[0].roundLabel).toBe("FINAL");

      const searchRes = await app.inject({
        method: "GET",
        url: `/api/v1/public/tournaments/${tournamentId}/schedule?q=Phuket&limit=1`
      });
      expect(searchRes.statusCode).toBe(200);
      expect(searchRes.json().data.matches).toHaveLength(1);
      expect(searchRes.json().data.publicScheduleMeta.filteredMatches).toBe(2);

      const invalidRes = await app.inject({
        method: "GET",
        url: `/api/v1/public/tournaments/${tournamentId}/schedule?status=UNKNOWN_BAD`
      });
      expect(invalidRes.statusCode).toBe(400);
    } finally {
      await app.close();
    }
  });
});
