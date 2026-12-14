import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Pool } from "mysql2/promise";
import { buildApiApp } from "../../apps/api/src/app.js";
import { clearPermissionRequestsForTest } from "../../apps/api/src/auth/permissionRequestService.js";
import {
  financeService,
  sponsorsDonationsService
} from "../../apps/api/src/finance/financeService.js";

function createMockPool() {
  const query = vi.fn(async (sql: string) => {
    const normalized = sql.replace(/\s+/g, " ").trim();
    if (normalized.includes("SELECT COUNT(*) AS n")) {
      return [[{ n: 3 }], []];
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
    query
  };
}

describe("Slice 1B-2 recovered Auth/Dashboard/TeamAccounts/Finance routes", () => {
  beforeEach(() => {
    process.env.AUTH_TEST_DISABLE_CSRF = "true";
    clearPermissionRequestsForTest();
    financeService._resetForTesting();
    financeService.seedDefaultEntries();
    sponsorsDonationsService._resetForTesting();
    sponsorsDonationsService.seedDefaults();
  });

  afterEach(() => {
    delete process.env.AUTH_TEST_DISABLE_CSRF;
  });

  it("enforces permission-request workflow and grants temporary finance.manage access to ADMIN", async () => {
    const { pool } = createMockPool();
    const app = buildApiApp({ pool });
    const adminId = "00000000-0000-4000-8000-0000000000aa";
    const superAdminId = "00000000-0000-4000-8000-0000000000a8";

    // Unauthenticated blocked
    const unauthRes = await app.inject({
      method: "GET",
      url: "/api/v1/finance/summary"
    });
    expect(unauthRes.statusCode).toBe(401);

    // ADMIN without active grant is forbidden from finance summary
    const deniedBeforeGrant = await app.inject({
      method: "GET",
      url: "/api/v1/finance/summary",
      headers: {
        "x-dev-user-role": "ADMIN",
        "x-dev-user-id": adminId
      }
    });
    expect(deniedBeforeGrant.statusCode).toBe(403);

    // ADMIN submits permission request for finance.manage
    const createReqRes = await app.inject({
      method: "POST",
      url: "/api/v1/auth/permission-requests",
      headers: {
        "x-dev-user-role": "ADMIN",
        "x-dev-user-id": adminId
      },
      payload: {
        moduleCode: "finance.manage",
        reason: "Record tournament team registration fees",
        durationHours: 12
      }
    });
    expect(createReqRes.statusCode).toBe(201);
    const createdReq = createReqRes.json().data.permissionRequest;
    expect(createdReq.status).toBe("PENDING");

    // ADMIN cannot self-approve
    const selfReviewRes = await app.inject({
      method: "POST",
      url: `/api/v1/auth/permission-requests/${createdReq.requestId}/review`,
      headers: {
        "x-dev-user-role": "ADMIN",
        "x-dev-user-id": adminId
      },
      payload: { status: "APPROVED" }
    });
    expect(selfReviewRes.statusCode).toBe(403);

    // SUPER_ADMIN approves request
    const approveRes = await app.inject({
      method: "POST",
      url: `/api/v1/auth/permission-requests/${createdReq.requestId}/review`,
      headers: {
        "x-dev-user-role": "SUPER_ADMIN",
        "x-dev-user-id": superAdminId
      },
      payload: { status: "APPROVED", note: "Approved for weekend tournament" }
    });
    expect(approveRes.statusCode).toBe(200);
    expect(approveRes.json().data.permissionRequest.status).toBe("APPROVED");

    // ADMIN can now access finance summary and record a RECORDED entry
    const summaryRes = await app.inject({
      method: "GET",
      url: "/api/v1/finance/summary",
      headers: {
        "x-dev-user-role": "ADMIN",
        "x-dev-user-id": adminId
      }
    });
    expect(summaryRes.statusCode).toBe(200);
    expect(summaryRes.json().data.summary.totalIncome).toBe(37000);
    expect(summaryRes.json().data.summary.totalExpense).toBe(17500);

    const createEntryRes = await app.inject({
      method: "POST",
      url: "/api/v1/finance/entries",
      headers: {
        "x-dev-user-role": "ADMIN",
        "x-dev-user-id": adminId
      },
      payload: {
        type: "INCOME",
        category: "TEAM_FEE",
        amount: 3000,
        description: "Team Alpha registration fee"
      }
    });
    expect(createEntryRes.statusCode).toBe(201);
    const entry = createEntryRes.json().data.entry;
    expect(entry.status).toBe("RECORDED");

    // SUPER_ADMIN reviews and approves the finance entry
    const reviewEntryRes = await app.inject({
      method: "POST",
      url: `/api/v1/finance/entries/${entry.id}/review`,
      headers: {
        "x-dev-user-role": "SUPER_ADMIN",
        "x-dev-user-id": superAdminId
      },
      payload: { action: "APPROVE", note: "Slip verified" }
    });
    expect(reviewEntryRes.statusCode).toBe(200);
    expect(reviewEntryRes.json().data.entry.status).toBe("APPROVED");

    await app.close();
  });

  it("serves public sponsors/donations and supports donation creation + Super Admin review", async () => {
    const { pool } = createMockPool();
    const app = buildApiApp({ pool });

    const sponsorsRes = await app.inject({ method: "GET", url: "/api/v1/sponsors" });
    expect(sponsorsRes.statusCode).toBe(200);
    expect(sponsorsRes.json().data.sponsors.length).toBeGreaterThanOrEqual(2);

    const donationsRes = await app.inject({ method: "GET", url: "/api/v1/donations" });
    expect(donationsRes.statusCode).toBe(200);
    expect(donationsRes.json().data.donations.length).toBeGreaterThanOrEqual(1);

    const badDonationRes = await app.inject({
      method: "POST",
      url: "/api/v1/donations",
      payload: { donorNameTh: "A", amount: -100 }
    });
    expect(badDonationRes.statusCode).toBe(400);

    const createDonRes = await app.inject({
      method: "POST",
      url: "/api/v1/donations",
      payload: {
        donorNameTh: "ชมรมบาสเกตบอลเยาวชน",
        amount: 2500,
        purposeTh: "สนับสนุนน้ำดื่มนักกีฬา"
      }
    });
    expect(createDonRes.statusCode).toBe(201);
    const createdDon = createDonRes.json().data.donation;
    expect(createdDon.status).toBe("PENDING_APPROVAL");

    const reviewDonRes = await app.inject({
      method: "POST",
      url: `/api/v1/donations/${createdDon.id}/review`,
      headers: {
        "x-dev-user-role": "SUPER_ADMIN",
        "x-dev-user-id": "00000000-0000-4000-8000-0000000000a8"
      },
      payload: { action: "APPROVE", note: "Confirmed" }
    });
    expect(reviewDonRes.statusCode).toBe(200);
    expect(reviewDonRes.json().data.donation.status).toBe("APPROVED");

    await app.close();
  });

  it("serves user dashboard with personalStats + admin systemSummary and guards team-accounts RBAC", async () => {
    const { pool } = createMockPool();
    const app = buildApiApp({ pool });

    const unauthDash = await app.inject({ method: "GET", url: "/api/v1/user/dashboard" });
    expect(unauthDash.statusCode).toBe(401);

    const adminDash = await app.inject({
      method: "GET",
      url: "/api/v1/user/dashboard",
      headers: {
        "x-dev-user-role": "ADMIN",
        "x-dev-user-id": "00000000-0000-4000-8000-000000000001"
      }
    });
    expect(adminDash.statusCode).toBe(200);
    const dashData = adminDash.json().data;
    expect(dashData.personalStats.overall.totalMatches).toBe(0);
    expect(dashData.systemSummary).toEqual({
      totalTournaments: 3,
      totalTeams: 3,
      activeMatches: 3,
      totalUsers: 3
    });

    const badImg = await app.inject({
      method: "PUT",
      url: "/api/v1/user/profile-image",
      headers: {
        "x-dev-user-role": "ADMIN",
        "x-dev-user-id": "00000000-0000-4000-8000-000000000001"
      },
      payload: { image: "javascript:alert(1)" }
    });
    expect(badImg.statusCode).toBe(400);

    const viewerTeamAccounts = await app.inject({
      method: "GET",
      url: "/api/v1/team-accounts",
      headers: {
        "x-dev-user-role": "VIEWER",
        "x-dev-user-id": "00000000-0000-4000-8000-000000000002"
      }
    });
    expect(viewerTeamAccounts.statusCode).toBe(403);

    const adminTeamAccounts = await app.inject({
      method: "GET",
      url: "/api/v1/team-accounts",
      headers: {
        "x-dev-user-role": "ADMIN",
        "x-dev-user-id": "00000000-0000-4000-8000-000000000001"
      }
    });
    expect(adminTeamAccounts.statusCode).toBe(200);
    expect(Array.isArray(adminTeamAccounts.json().data.users)).toBe(true);

    const invalidCreateAcc = await app.inject({
      method: "POST",
      url: "/api/v1/team-accounts",
      headers: {
        "x-dev-user-role": "ADMIN",
        "x-dev-user-id": "00000000-0000-4000-8000-000000000001"
      },
      payload: { displayName: "No Email Or Username", password: "secret", role: "ATHLETE" }
    });
    expect(invalidCreateAcc.statusCode).toBe(400);

    await app.close();
  });
});
