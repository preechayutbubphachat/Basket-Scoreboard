import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Pool } from "mysql2/promise";
import { buildApiApp } from "../../apps/api/src/app.js";
import { _resetCustomRuleProfilesForTesting } from "../../apps/api/src/rules/ruleProfileService.js";

function createRm14MockPool() {
  const insertedAudits: unknown[][] = [];
  const query = vi.fn(async (sql: string, params?: unknown[]) => {
    const norm = sql.replace(/\s+/g, " ").trim();
    if (norm.includes("GROUP BY rule_profile_id")) {
      return [[{ rule_profile_id: "FIBA_2024", cnt: 8 }], []];
    }
    if (norm.includes("INSERT INTO audit_logs")) {
      insertedAudits.push(params ?? []);
      return [{ affectedRows: 1 }, []];
    }
    return [[], []];
  });

  const getConnection = vi.fn(async () => ({
    beginTransaction: vi.fn(async () => undefined),
    commit: vi.fn(async () => undefined),
    rollback: vi.fn(async () => undefined),
    release: vi.fn(),
    query
  }));

  return {
    pool: { query, getConnection, end: vi.fn(async () => undefined) } as unknown as Pool,
    insertedAudits
  };
}

describe("RM-14-P1 Rule Profile Registry & Immutability APIs", () => {
  beforeEach(() => {
    process.env.AUTH_TEST_DISABLE_CSRF = "true";
    _resetCustomRuleProfilesForTesting();
  });

  afterEach(() => {
    delete process.env.AUTH_TEST_DISABLE_CSRF;
  });

  it("enforces admin RBAC and returns built-in profiles with live usage & NEEDS_SOURCE notices", async () => {
    const { pool } = createRm14MockPool();
    const app = buildApiApp({ pool });

    const unauth = await app.inject({ method: "GET", url: "/api/v1/admin/rule-profiles" });
    expect(unauth.statusCode).toBe(401);

    const viewer = await app.inject({
      method: "GET",
      url: "/api/v1/admin/rule-profiles",
      headers: { "x-dev-user-role": "VIEWER", "x-dev-user-id": "00000000-0000-4000-8000-000000000002" }
    });
    expect(viewer.statusCode).toBe(403);

    const admin = await app.inject({
      method: "GET",
      url: "/api/v1/admin/rule-profiles",
      headers: { "x-dev-user-role": "ADMIN", "x-dev-user-id": "00000000-0000-4000-8000-000000000001" }
    });
    expect(admin.statusCode).toBe(200);
    const profiles = admin.json().data.profiles;
    const fiba = profiles.find((p: { profileId: string }) => p.profileId === "FIBA_2024");
    expect(fiba.inUseMatchCount).toBe(8);
    expect(fiba.immutable).toBe(true);
    expect(fiba.needsSourceNotices[0]).toContain("NEEDS SOURCE");

    await app.close();
  });

  it("rejects overwriting existing immutable profiles (409) and audits new versioned profiles (201)", async () => {
    const { pool, insertedAudits } = createRm14MockPool();
    const app = buildApiApp({ pool });

    const dup = await app.inject({
      method: "POST",
      url: "/api/v1/admin/rule-profiles",
      headers: { "x-dev-user-role": "ADMIN", "x-dev-user-id": "00000000-0000-4000-8000-000000000001" },
      payload: {
        profileId: "FIBA_2024",
        version: "2024.2",
        displayName: "Attempted Overwrite",
        sourceStatus: "NEEDS_SOURCE",
        periodCount: 4,
        periodSeconds: 600,
        shotClockSeconds: 24,
        personalFoulLimit: 5,
        reason: "Testing immutability"
      }
    });
    expect(dup.statusCode).toBe(409);

    const created = await app.inject({
      method: "POST",
      url: "/api/v1/admin/rule-profiles",
      headers: { "x-dev-user-role": "ADMIN", "x-dev-user-id": "00000000-0000-4000-8000-000000000001" },
      payload: {
        profileId: "LOCAL_U18_V2",
        version: "2.0",
        displayName: "Local Youth U18 Trial",
        sourceStatus: "NEEDS_SOURCE",
        periodCount: 4,
        periodSeconds: 480,
        shotClockSeconds: 24,
        personalFoulLimit: 5,
        reason: "Youth tournament 8-minute quarters"
      }
    });
    expect(created.statusCode).toBe(201);
    expect(created.json().data.profile.needsSourceNotices[0]).toContain("NEEDS SOURCE");
    expect(insertedAudits.length).toBe(1);

    await app.close();
  });
});
