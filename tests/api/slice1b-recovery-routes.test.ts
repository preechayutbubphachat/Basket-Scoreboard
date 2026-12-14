import { afterEach, describe, expect, it, vi } from "vitest";
import { buildApiApp } from "../../apps/api/src/app";
import { getSwrCached, invalidateSwrCache } from "../../apps/api/src/lib/swrCache";
import { hashPassword, verifyPassword } from "../../apps/api/src/auth/passwords";
import { generateRandomMockAthleteIdentity } from "../../apps/api/src/routes/tournamentTeamAthleteRoutes";

const tournamentId = "22222222-2222-4222-8222-222222222222";
const divisionId = "33333333-3333-4333-8333-333333333333";
const teamId = "44444444-4444-4444-8444-444444444444";

describe("Slice 1B ArenaScore backend recovery (media, athletes, RM-08 registration, team management)", () => {
  const apps: Array<ReturnType<typeof buildApiApp>> = [];

  afterEach(async () => {
    invalidateSwrCache();
    while (apps.length > 0) {
      await apps.pop()?.close();
    }
  });

  it("caches and invalidates SWR entries and verifies sha256-bcrypt passwords", async () => {
    let calls = 0;
    const first = await getSwrCached("slice1b:key", async () => {
      calls += 1;
      return { value: calls };
    });
    const second = await getSwrCached("slice1b:key", async () => {
      calls += 1;
      return { value: calls };
    });
    expect(first).toEqual({ value: 1 });
    expect(second).toEqual({ value: 1 });
    expect(calls).toBe(1);

    const hash = await hashPassword("ArenaScore2026!");
    expect(hash.startsWith("sha256-bcrypt:")).toBe(true);
    await expect(verifyPassword("ArenaScore2026!", hash)).resolves.toBe(true);
    await expect(verifyPassword("wrong-password", hash)).resolves.toBe(false);

    const mockIdentity = generateRandomMockAthleteIdentity();
    expect(mockIdentity.username).toMatch(/^temp_[0-9a-f]{6}$/);
  });

  it("enforces auth/RBAC on recovered athlete, RM-08 registration, team-management, and media routes", async () => {
    const query = vi.fn(async () => [[]]);
    const connection = { query, release: vi.fn() };
    const pool = { query, getConnection: vi.fn(async () => connection) } as never;
    const app = buildApiApp({ pool });
    apps.push(app);

    const athleteUnauth = await app.inject({ method: "GET", url: "/api/v1/athletes/me" });
    expect(athleteUnauth.statusCode).toBe(401);

    const athleteOk = await app.inject({
      method: "GET",
      url: "/api/v1/athletes/me",
      headers: { "x-dev-user-role": "VIEWER" }
    });
    expect(athleteOk.statusCode).toBe(200);
    expect(athleteOk.json().profile.fullName).toBeTruthy();

    const regDenied = await app.inject({
      method: "GET",
      url: `/api/v1/divisions/${divisionId}/teams/${teamId}/officials`,
      headers: { "x-dev-user-role": "SCORER" }
    });
    expect(regDenied.statusCode).toBe(403);

    const tmDenied = await app.inject({
      method: "GET",
      url: `/api/v1/tournaments/${tournamentId}/team-management`,
      headers: { "x-dev-user-role": "SCORER" }
    });
    expect(tmDenied.statusCode).toBe(403);

    const badMedia = await app.inject({
      method: "GET",
      url: "/api/v1/media/invalid/not-a-uuid/bad.txt"
    });
    expect(badMedia.statusCode).toBe(400);
  });
});
