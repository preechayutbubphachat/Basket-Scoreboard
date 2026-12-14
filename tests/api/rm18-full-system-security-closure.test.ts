import { describe, expect, it } from "vitest";
import { buildApiApp } from "../../apps/api/src/app";

function createClosurePool() {
  const tournamentId = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
  const matchId = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";

  return {
    tournamentId,
    matchId,
    pool: {
      async query(sql: string, params: unknown[] = []) {
        if (sql.includes("SELECT 1")) {
          return [[{ ok: 1 }], []];
        }
        if (sql.includes("COUNT(*) AS tournament_exists")) {
          return [[{ tournament_exists: params[0] === tournamentId ? 1 : 0 }], []];
        }
        if (sql.includes("FROM tournaments t") && sql.includes("match_count")) {
          return [[{
            tournament_id: tournamentId,
            name: "Closure Verification Cup",
            status: "ACTIVE",
            match_count: 1,
            live_match_count: 0,
            finished_match_count: 1
          }], []];
        }
        if (sql.includes("FROM matches m") && sql.includes("projection_data")) {
          return [[{
            match_id: matchId,
            tournament_id: tournamentId,
            tournament_name: "Closure Verification Cup",
            stage_name: null,
            group_name: null,
            round_label: "FINAL",
            court_id: "c1",
            court_label: "Court 1",
            venue_label: "Main Hall",
            scheduled_at: "2026-12-14T10:00:00.000Z",
            home_team_id: "t1",
            home_team_name: "Home Stars",
            away_team_id: "t2",
            away_team_name: "Away Comets",
            match_status: "FINAL",
            match_metadata: null,
            projection_data: JSON.stringify({
              status: "FINAL",
              homeScore: 72,
              awayScore: 68,
              currentSeq: 99
            }),
            last_event_seq: 99
          }], []];
        }
        return [[], []];
      }
    }
  };
}

describe("RM-18 Full-System Security, RBAC & Public/Private Boundary Closure", () => {
  it("enforces deny-by-default 401 (unauthenticated) and 403 (VIEWER) across RM-10 to RM-15 admin endpoints", async () => {
    const { pool, tournamentId } = createClosurePool();
    const app = buildApiApp({ pool: pool as never });

    const adminEndpoints: Array<{ method: "GET" | "POST" | "PATCH"; url: string; payload?: unknown }> = [
      { method: "GET", url: "/api/v1/admin/courts/operations" },
      { method: "GET", url: "/api/v1/admin/tournaments/overview" },
      {
        method: "PATCH",
        url: `/api/v1/admin/tournaments/${tournamentId}/status`,
        payload: { status: "ACTIVE", reason: "Closure test" }
      },
      { method: "GET", url: "/api/v1/admin/rule-profiles" },
      {
        method: "POST",
        url: "/api/v1/admin/rule-profiles",
        payload: { name: "Test Profile", code: "TEST_1", reason: "Closure test" }
      },
      { method: "GET", url: "/api/v1/admin/audit-logs" },
      { method: "GET", url: "/api/v1/admin/audit-logs/export.csv" }
    ];

    try {
      for (const ep of adminEndpoints) {
        const anonRes = await app.inject({
          method: ep.method,
          url: ep.url,
          payload: ep.payload
        });
        expect(anonRes.statusCode, `Expected 401 for anon ${ep.method} ${ep.url}`).toBe(401);

        const viewerRes = await app.inject({
          method: ep.method,
          url: ep.url,
          headers: { "x-dev-user-role": "VIEWER" },
          payload: ep.payload
        });
        expect(viewerRes.statusCode, `Expected 403 for VIEWER ${ep.method} ${ep.url}`).toBe(403);
      }
    } finally {
      await app.close();
    }
  });

  it("keeps public endpoints unauthenticated, read-only, and free of private/internal metadata", async () => {
    const { pool, tournamentId } = createClosurePool();
    const app = buildApiApp({ pool: pool as never });

    try {
      const publicUrls = [
        "/api/v1/public/tournaments",
        `/api/v1/public/tournaments/${tournamentId}/schedule`,
        `/api/v1/public/tournaments/${tournamentId}/standings`,
        "/api/v1/health"
      ];

      for (const url of publicUrls) {
        const res = await app.inject({ method: "GET", url });
        expect(res.statusCode, `Expected 200 for public GET ${url}`).toBe(200);
        const text = res.body;
        expect(text).not.toMatch(/currentSeq|password|csrfToken|sessionToken|DB_PASSWORD|SESSION_SECRET/i);
        expect(text).not.toContain("\"conflicts\"");
        expect(text).not.toContain("\"operations\"");
        expect(text).not.toContain("\"readiness\"");
      }
    } finally {
      await app.close();
    }
  });
});
