import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { buildApiApp } from "../../apps/api/src/app";

const MATCH_ID = "22222222-2222-4222-8222-222222222222";

function createOfficialsPool() {
  return {
    async query(sql: string) {
      if (sql.includes("FROM matches")) {
        return [[{ count: 1, id: MATCH_ID, match_id: MATCH_ID, status: "SCHEDULED" }], []];
      }
      if (sql.includes("FROM users")) {
        return [
          [
            {
              user_id: "u-ref-1",
              id: "u-ref-1",
              email: "ref@arenascore.local",
              display_name: "Referee One",
              role: "REFEREE",
              role_code: "REFEREE",
              is_active: 1,
              status: "ACTIVE"
            }
          ],
          []
        ];
      }
      return [[], []];
    }
  };
}

describe("Task 3: SUPER_ADMIN RBAC on Officials & Admin API Routes", () => {
  beforeEach(() => {
    vi.stubEnv("AUTH_TEST_PROVIDER", "dev-header");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  test("SUPER_ADMIN gets 200 on official-candidates and match officials, while VIEWER gets 403 and anonymous gets 401", async () => {
    const app = buildApiApp({ pool: createOfficialsPool() as never });
    const urls = [
      "/api/v1/users/official-candidates",
      `/api/v1/matches/${MATCH_ID}/officials`
    ];

    try {
      for (const url of urls) {
        const anonRes = await app.inject({ method: "GET", url });
        expect(anonRes.statusCode, `Expected 401 for anonymous GET ${url}`).toBe(401);

        const viewerRes = await app.inject({
          method: "GET",
          url,
          headers: { "x-dev-user-role": "VIEWER" }
        });
        expect(viewerRes.statusCode, `Expected 403 for VIEWER GET ${url}`).toBe(403);

        const superAdminRes = await app.inject({
          method: "GET",
          url,
          headers: { "x-dev-user-role": "SUPER_ADMIN" }
        });
        expect(superAdminRes.statusCode, `Expected 200 for SUPER_ADMIN GET ${url}`).toBe(200);
      }
    } finally {
      await app.close();
    }
  });
});
