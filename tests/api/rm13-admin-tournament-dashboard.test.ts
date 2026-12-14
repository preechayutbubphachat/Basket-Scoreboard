import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Pool } from "mysql2/promise";
import { buildApiApp } from "../../apps/api/src/app.js";

function createRm13MockPool() {
  const insertedAudits: unknown[][] = [];

  const query = vi.fn(async (sql: string, params?: unknown[]) => {
    const norm = sql.replace(/\s+/g, " ").trim();
    if (norm.includes("SELECT COUNT(*) AS n FROM teams")) return [[{ n: 12 }], []];
    if (norm.includes("SELECT COUNT(*) AS n FROM venues")) return [[{ n: 2 }], []];
    if (norm.includes("SELECT COUNT(*) AS n FROM courts")) return [[{ n: 4 }], []];
    if (norm.includes("FROM audit_logs")) {
      return [[{
        audit_id: "aud-1",
        entity_type: "tournament",
        entity_id: "11111111-1111-4111-8111-111111111111",
        action: "TOURNAMENT_STATUS_UPDATED",
        actor_role: "ADMIN",
        reason: "Published tournament schedule",
        created_at: new Date("2026-12-14T12:00:00.000Z")
      }], []];
    }
    if (norm.includes("SELECT tournament_id, name, status FROM tournaments WHERE tournament_id = ? FOR UPDATE")) {
      return [[{
        tournament_id: "11111111-1111-4111-8111-111111111111",
        name: "FIBA Cup 2026",
        status: "DRAFT"
      }], []];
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

describe("RM-13-P1 Admin Tournament Dashboard APIs", () => {
  beforeEach(() => {
    process.env.AUTH_TEST_DISABLE_CSRF = "true";
  });

  afterEach(() => {
    delete process.env.AUTH_TEST_DISABLE_CSRF;
  });

  it("enforces ADMIN/SUPER_ADMIN RBAC on overview and returns metrics + audit activity", async () => {
    const { pool } = createRm13MockPool();
    const app = buildApiApp({ pool });

    const unauth = await app.inject({ method: "GET", url: "/api/v1/admin/tournaments/overview" });
    expect(unauth.statusCode).toBe(401);

    const viewer = await app.inject({
      method: "GET",
      url: "/api/v1/admin/tournaments/overview",
      headers: { "x-dev-user-role": "VIEWER", "x-dev-user-id": "00000000-0000-4000-8000-000000000002" }
    });
    expect(viewer.statusCode).toBe(403);

    const admin = await app.inject({
      method: "GET",
      url: "/api/v1/admin/tournaments/overview",
      headers: { "x-dev-user-role": "ADMIN", "x-dev-user-id": "00000000-0000-4000-8000-000000000001" }
    });
    expect(admin.statusCode).toBe(200);
    const data = admin.json().data;
    expect(data.metrics.totalTeams).toBe(12);
    expect(data.metrics.totalVenues).toBe(2);
    expect(data.metrics.totalCourts).toBe(4);
    expect(data.recentAuditActivity).toHaveLength(1);

    await app.close();
  });

  it("requires non-empty reason and writes audit_logs on guarded tournament status transition", async () => {
    const { pool, insertedAudits } = createRm13MockPool();
    const app = buildApiApp({ pool });
    const tid = "11111111-1111-4111-8111-111111111111";

    const missingReason = await app.inject({
      method: "PATCH",
      url: `/api/v1/admin/tournaments/${tid}/status`,
      headers: { "x-dev-user-role": "SUPER_ADMIN", "x-dev-user-id": "00000000-0000-4000-8000-0000000000a8" },
      payload: { status: "ACTIVE", reason: "" }
    });
    expect(missingReason.statusCode).toBe(400);

    const ok = await app.inject({
      method: "PATCH",
      url: `/api/v1/admin/tournaments/${tid}/status`,
      headers: { "x-dev-user-role": "SUPER_ADMIN", "x-dev-user-id": "00000000-0000-4000-8000-0000000000a8" },
      payload: { status: "ACTIVE", reason: "Schedule verified and ready to launch" }
    });
    expect(ok.statusCode).toBe(200);
    expect(ok.json().data.previousStatus).toBe("DRAFT");
    expect(ok.json().data.status).toBe("ACTIVE");
    expect(insertedAudits.length).toBe(1);

    await app.close();
  });
});
