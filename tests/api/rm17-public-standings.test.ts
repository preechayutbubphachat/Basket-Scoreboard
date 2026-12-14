import { describe, expect, it } from "vitest";
import { buildApiApp } from "../../apps/api/src/app";

const tournamentId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

function createRm17StandingsPool() {
  const calls: Array<{ sql: string; params: unknown[] }> = [];
  const tournamentRows = [
    {
      tournament_id: tournamentId,
      name: "Thailand Cup 2026",
      status: "ACTIVE",
      match_count: 5,
      live_match_count: 0,
      finished_match_count: 2
    }
  ];

  const matchRows = [
    {
      match_id: "m1",
      home_team_id: "team-alpha",
      home_team_name: "Alpha Hoops",
      away_team_id: "team-gamma",
      away_team_name: "Gamma Squad",
      match_status: "FINAL",
      projection_data: JSON.stringify({
        status: "FINAL",
        homeScore: 80,
        awayScore: 70
      })
    },
    {
      match_id: "m2",
      home_team_id: "team-beta",
      home_team_name: "Beta Flyers",
      away_team_id: "team-delta",
      away_team_name: "Delta Stars",
      match_status: "FINISHED",
      projection_data: JSON.stringify({
        status: "FINISHED",
        homeScore: 80,
        awayScore: 70
      })
    },
    // Defense-in-depth unpublished rows that must be excluded on public standings
    {
      match_id: "m-draft",
      home_team_id: "team-secret",
      home_team_name: "Secret Draft Club",
      away_team_id: "team-alpha",
      away_team_name: "Alpha Hoops",
      match_status: "DRAFT",
      projection_data: null
    },
    {
      match_id: "m-cancelled",
      home_team_id: "team-cancelled",
      home_team_name: "Cancelled Club",
      away_team_id: "team-beta",
      away_team_name: "Beta Flyers",
      match_status: "CANCELLED",
      projection_data: null
    }
  ];

  return {
    calls,
    pool: {
      async query(sql: string, params: unknown[] = []) {
        calls.push({ sql, params });
        if (sql.includes("COUNT(*) AS tournament_exists")) {
          return [[{ tournament_exists: params[0] === tournamentId ? 1 : 0 }], []];
        }
        if (sql.includes("FROM tournaments t") && sql.includes("match_count")) {
          return [tournamentRows, []];
        }
        if (sql.includes("FROM matches m") && sql.includes("projection_data")) {
          return [params[0] === tournamentId ? matchRows : [], []];
        }
        return [[], []];
      }
    }
  };
}

describe("RM-17 Public Standings Dashboard API", () => {
  it("excludes DRAFT/CANCELLED rows, computes shared rank/winPct/recentForm, and marks provisional ties", async () => {
    const { pool, calls } = createRm17StandingsPool();
    const app = buildApiApp({ pool: pool as never });
    try {
      const res = await app.inject({
        method: "GET",
        url: `/api/v1/public/tournaments/${tournamentId}/standings`
      });

      expect(res.statusCode).toBe(200);
      const body = res.json<{
        ok: boolean;
        data: {
          isOfficial: boolean;
          rulesNotice: string;
          summary: { teamCount: number; finishedMatchCount: number; excludedMatchCount: number };
          rows: Array<{
            rank: number;
            teamId: string;
            teamName: string;
            winPct: number | null;
            recentForm: string[];
            tieStatus: string;
          }>;
        };
      }>();

      expect(body.ok).toBe(true);
      expect(body.data.isOfficial).toBe(false);
      expect(body.data.rulesNotice).toContain("[NEEDS SOURCE]");
      expect(body.data.summary).toEqual({
        teamCount: 4,
        finishedMatchCount: 2,
        excludedMatchCount: 0
      });

      // Alpha Hoops and Beta Flyers share identical W=1, +/-=+10, PF=80 => both rank 1, TIE_UNRESOLVED
      const alpha = body.data.rows.find((r) => r.teamId === "team-alpha");
      const beta = body.data.rows.find((r) => r.teamId === "team-beta");
      const gamma = body.data.rows.find((r) => r.teamId === "team-gamma");

      expect(alpha).toMatchObject({ rank: 1, winPct: 1, recentForm: ["W"], tieStatus: "TIE_UNRESOLVED" });
      expect(beta).toMatchObject({ rank: 1, winPct: 1, recentForm: ["W"], tieStatus: "TIE_UNRESOLVED" });
      expect(gamma).toMatchObject({ rank: 3, winPct: 0, recentForm: ["L"], tieStatus: "TIE_UNRESOLVED" });

      const rawJson = JSON.stringify(body);
      expect(rawJson).not.toContain("Secret Draft Club");
      expect(rawJson).not.toContain("Cancelled Club");
      expect(rawJson).not.toMatch(/currentSeq|actor|session|csrf|password|correctionDetails/i);

      const standingsQuery = calls.find((c) => c.sql.includes("FROM matches m"));
      expect(standingsQuery?.sql).toContain("m.status IN ('SCHEDULED', 'LIVE', 'FINAL', 'FINISHED')");
    } finally {
      await app.close();
    }
  });
});
