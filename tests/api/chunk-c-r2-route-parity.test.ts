import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { buildApiApp } from "../../apps/api/src/app";

const TOURNAMENT_ID = "11111111-1111-4111-8111-111111111111";

function createChunkCPool() {
  return {
    async query(sql: string) {
      if (sql.includes("FROM sponsors")) {
        return [
          [
            {
              sponsor_id: "sp-1",
              name: "ProHoops Gear",
              tier: "Platinum",
              category: "Equipment",
              description: "Official match gear",
              logo_url: "/uploads/logo.png",
              website_url: "https://example.com",
              is_active: 1,
              sort_order: 1
            }
          ],
          []
        ];
      }
      if (sql.includes("FROM finance_entries") || sql.includes("FROM donations")) {
        return [
          [
            {
              entry_id: "fin-1",
              description: "Youth Basketball Fund",
              donor_name: "Alumni Club",
              amount: 25000,
              entry_type: "INCOME",
              category: "DONATION",
              created_at: "2026-12-15T00:00:00.000Z"
            }
          ],
          []
        ];
      }
      if (sql.includes("FROM users")) {
        return [
          [
            {
              user_id: "u-admin-1",
              email: "admin@arenascore.local",
              display_name: "Arena Admin",
              role_code: "ADMIN",
              role: "ADMIN",
              status: "ACTIVE",
              password_hash: "super-secret-bcrypt-hash-do-not-leak",
              created_at: "2026-12-15T00:00:00.000Z"
            }
          ],
          []
        ];
      }
      if (sql.includes("FROM tournaments")) {
        return [
          [
            {
              tournament_id: TOURNAMENT_ID,
              name: "Thailand Cup 2026",
              status: "ACTIVE",
              rules_json: JSON.stringify({ format: "5x5", periodMinutes: 10 }),
              settings_json: null
            }
          ],
          []
        ];
      }
      return [[], []];
    }
  };
}

describe("Chunk C: r2 Backend Route Parity (Public Sponsors/Donors, User/Team, Auth, Local Manual)", () => {
  beforeEach(() => {
    vi.stubEnv("AUTH_TEST_PROVIDER", "dev-header");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  test("public /api/v1/public/sponsors and /api/v1/public/donors return 200 without auth and expose zero private/secret fields", async () => {
    const app = buildApiApp({ pool: createChunkCPool() as never });
    try {
      const sponsorsRes = await app.inject({ method: "GET", url: "/api/v1/public/sponsors" });
      expect(sponsorsRes.statusCode).toBe(200);
      expect(String(sponsorsRes.headers["cache-control"] ?? "")).toContain("public");
      const sponsorsText = sponsorsRes.body;
      expect(sponsorsText).not.toContain("password_hash");
      expect(sponsorsText).not.toContain("passwordHash");
      expect(sponsorsText).not.toContain("sessionToken");

      const donorsRes = await app.inject({ method: "GET", url: "/api/v1/public/donors" });
      expect(donorsRes.statusCode).toBe(200);
      expect(String(donorsRes.headers["cache-control"] ?? "")).toContain("public");
      const donorsText = donorsRes.body;
      expect(donorsText).not.toContain("password_hash");
      expect(donorsText).not.toContain("passwordHash");
      expect(donorsText).not.toContain("sessionToken");
    } finally {
      await app.close();
    }
  });

  test("protected user, team, auth, court-operations, and local-manual routes reject unauthenticated requests with 401", async () => {
    const app = buildApiApp({ pool: createChunkCPool() as never });
    const protectedUrls = [
      "/api/v1/user/dashboard",
      "/api/v1/user/profile",
      "/api/v1/team-accounts",
      "/api/v1/auth/session",
      "/api/v1/auth/users",
      `/api/v1/tournaments/${TOURNAMENT_ID}/court-operations`,
      `/api/v1/tournaments/${TOURNAMENT_ID}/local-manual/status`
    ];

    try {
      for (const url of protectedUrls) {
        const res = await app.inject({ method: "GET", url });
        expect(res.statusCode, `Expected 401 for anonymous GET ${url}`).toBe(401);
        expect(String(res.headers["cache-control"] ?? "")).not.toContain("public");
      }
    } finally {
      await app.close();
    }
  });

  test("admin-only routes reject VIEWER with 403 and succeed for ADMIN/SUPER_ADMIN without leaking password hashes", async () => {
    const app = buildApiApp({ pool: createChunkCPool() as never });
    const adminUrls = [
      "/api/v1/auth/users",
      `/api/v1/tournaments/${TOURNAMENT_ID}/court-operations`,
      `/api/v1/tournaments/${TOURNAMENT_ID}/local-manual/status`
    ];

    try {
      for (const url of adminUrls) {
        const viewerRes = await app.inject({
          method: "GET",
          url,
          headers: { "x-dev-user-role": "VIEWER" }
        });
        expect(viewerRes.statusCode, `Expected 403 for VIEWER GET ${url}`).toBe(403);

        const adminRes = await app.inject({
          method: "GET",
          url,
          headers: { "x-dev-user-role": "ADMIN" }
        });
        expect(adminRes.statusCode, `Expected 200 for ADMIN GET ${url}`).toBe(200);
        expect(adminRes.body).not.toContain("password_hash");
        expect(adminRes.body).not.toContain("passwordHash");
        expect(adminRes.body).not.toContain("super-secret-bcrypt-hash");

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
