import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";

const appSource = readFileSync("apps/web/src/App.tsx", "utf8");
const apiClientSource = readFileSync("apps/web/src/lib/apiClient.ts", "utf8");

describe("RM-09-P2 Match Pairing Dashboard UI actions & quick links", () => {
  test("exposes updateMatchSchedule, postponeMatch, and cancelMatch on web API client", () => {
    expect(apiClientSource).toContain("async updateMatchSchedule(");
    expect(apiClientSource).toContain('method: "PATCH"');
    expect(apiClientSource).toContain("async postponeMatch(");
    expect(apiClientSource).toContain("/postpone");
    expect(apiClientSource).toContain("async cancelMatch(");
    expect(apiClientSource).toContain("/cancel");
  });

  test("wires quick links and guarded Edit/Postpone/Cancel controls into AdminTournamentSchedulePage", () => {
    const start = appSource.indexOf("function AdminTournamentSchedulePage");
    const end = appSource.indexOf("function AdminTournamentDisplayThemePage", start);
    expect(start).toBeGreaterThanOrEqual(0);
    expect(end).toBeGreaterThan(start);
    const page = appSource.slice(start, end);

    expect(page).toContain("Assign Officials");
    expect(page).toContain("Setup Roster");
    expect(page).toContain("Setup Lineup");
    expect(page).toContain('aria-label="Guarded pairing actions"');
    expect(page).toContain("Edit Schedule");
    expect(page).toContain("Postpone Match");
    expect(page).toContain("Cancel Match");
    expect(page).toContain("Confirm match cancellation");
    expect(page).toContain("api.updateMatchSchedule(");
    expect(page).toContain("api.postponeMatch(");
    expect(page).toContain("api.cancelMatch(");
  });
});
