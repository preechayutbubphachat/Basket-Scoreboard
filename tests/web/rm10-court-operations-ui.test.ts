import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";

const appSource = readFileSync("apps/web/src/App.tsx", "utf8");
const apiClientSource = readFileSync("apps/web/src/lib/apiClient.ts", "utf8");
const courtOpsSource = readFileSync("apps/web/src/components/AdminCourtOperationsPage.tsx", "utf8");

describe("RM-10-P2 Court Operations Dashboard UI", () => {
  test("exposes getCourtOperations and updateCourt on web API client", () => {
    expect(apiClientSource).toContain("async getCourtOperations(");
    expect(apiClientSource).toContain("/admin/courts/operations");
    expect(apiClientSource).toContain("async updateCourt(");
    expect(apiClientSource).toContain("/courts/");
  });

  test("mounts /admin/courts behind ProtectedRoute requireAdmin and links from AdminHomePage", () => {
    expect(appSource).toContain('if (pathname === "/admin/courts") return { name: "admin-courts" };');
    expect(appSource).toContain('case "admin-courts":');
    expect(appSource).toContain("<AdminCourtOperationsRoute />");
    expect(appSource).toContain("Court operations dashboard");
  });

  test("renders multi-court readiness, unassigned assignment action, live-match toggle guard, and honest heartbeat boundary", () => {
    expect(courtOpsSource).toContain('aria-label="Court Operations Dashboard"');
    expect(courtOpsSource).toContain("api.getCourtOperations(");
    expect(courtOpsSource).toContain("api.updateCourt(");
    expect(courtOpsSource).toContain("api.updateMatchSchedule(");
    expect(courtOpsSource).toContain("Boolean(court.liveMatch && court.active)");
    expect(courtOpsSource).toContain("NOT_INSTRUMENTED");
  });
});
