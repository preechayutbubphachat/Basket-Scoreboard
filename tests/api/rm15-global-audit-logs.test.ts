import { describe, expect, it, vi } from "vitest";
import type { Pool } from "mysql2/promise";
import { buildApiApp } from "../../apps/api/src/app.js";

function createRm15MockPool() {
  const query = vi.fn(async (sql: string) => {
    const norm = sql.replace(/\s+/g, " ").trim();
    if (norm.includes("SELECT COUNT(*) AS n FROM audit_logs")) {
      return [[{ n: 2 }], []];
    }
    if (norm.includes("FROM audit_logs")) {
      return [[
        {
          audit_id: "aud-1",
          entity_type: "match",
          entity_id: "11111111-1111-4111-8111-111111111111",
          action: "SCORE_CORRECTION_APPLIED",
          actor_user_id: "u1",
          actor_role: "ADMIN",
          device_id: "dev-1",
          old_value: JSON.stringify({ points: 3 }),
          new_value: JSON.stringify({ points: 2 }),
          reason: "Foot on line, confirmed by referee",
          correlation_id: "corr-1",
          causation_id: null,
          event_seq: 14,
          created_at: new Date("2026-12-14T12:00:00.000Z")
        },
        {
          audit_id: "aud-2",
          entity_type: "tournament",
          entity_id: "22222222-2222-4222-8222-222222222222",
          action: "TOURNAMENT_STATUS_UPDATED",
          actor_user_id: "u1",
          actor_role: "SUPER_ADMIN",
          device_id: "dev-1",
          old_value: JSON.stringify({ status: "DRAFT" }),
          new_value: JSON.stringify({ status: "ACTIVE" }),
          reason: null,
          correlation_id: "corr-2",
          causation_id: null,
          event_seq: null,
          created_at: new Date("2026-12-14T11:55:00.000Z")
        }
      ], []];
    }
    return [[], []];
  });

  return {
    pool: { query, getConnection: vi.fn(), end: vi.fn(async () => undefined) } as unknown as Pool
  };
}

describe("RM-15-P1 Global Audit Log Search & CSV Export API", () => {
  it("enforces ADMIN/SUPER_ADMIN RBAC and returns paginated audit logs with summary", async () => {
    const { pool } = createRm15MockPool();
    const app = buildApiApp({ pool });

    const unauth = await app.inject({ method: "GET", url: "/api/v1/admin/audit-logs" });
    expect(unauth.statusCode).toBe(401);

    const viewer = await app.inject({
      method: "GET",
      url: "/api/v1/admin/audit-logs",
      headers: { "x-dev-user-role": "VIEWER", "x-dev-user-id": "00000000-0000-4000-8000-000000000002" }
    });
    expect(viewer.statusCode).toBe(403);

    const admin = await app.inject({
      method: "GET",
      url: "/api/v1/admin/audit-logs?entityType=match&limit=25",
      headers: { "x-dev-user-role": "ADMIN", "x-dev-user-id": "00000000-0000-4000-8000-000000000001" }
    });
    expect(admin.statusCode).toBe(200);
    const data = admin.json().data;
    expect(data.totalCount).toBe(2);
    expect(data.summary.correctionActionCount).toBe(1);
    expect(data.summary.withReasonCount).toBe(1);
    expect(data.summary.missingReasonCount).toBe(1);

    await app.close();
  });

  it("exports sanitized RFC 4180 CSV for authorized admin users", async () => {
    const { pool } = createRm15MockPool();
    const app = buildApiApp({ pool });

    const csvRes = await app.inject({
      method: "GET",
      url: "/api/v1/admin/audit-logs/export.csv",
      headers: { "x-dev-user-role": "SUPER_ADMIN", "x-dev-user-id": "00000000-0000-4000-8000-0000000000a8" }
    });
    expect(csvRes.statusCode).toBe(200);
    expect(csvRes.headers["content-type"]).toContain("text/csv");
    expect(csvRes.body).toContain("auditId,createdAt,entityType,entityId,action");
    expect(csvRes.body).toContain('"Foot on line, confirmed by referee"');

    await app.close();
  });
});
