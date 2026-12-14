import { describe, expect, it, vi } from "vitest";
import type { Pool } from "mysql2/promise";
import {
  fiba3x3LocalDefaults,
  localManualRulesSchema,
  localOfficiatingActionSchema,
  localPersonalFoulLimitReached
} from "@basket-scoreboard/api-contracts";
import { buildApiApp } from "../../apps/api/src/app.js";
import {
  isAllowedClockSet,
  isAllowedShotClockReset,
  localMatchOutcome,
  localScoreOptions,
  localStarterCount
} from "../../apps/api/src/tournaments/localManualRulesEngine.js";
import {
  compareLocalRanking,
  localRankingKey,
  parseLocalRankingPolicy
} from "../../apps/api/src/tournaments/localRankingPolicy.js";
import {
  localPublicationFingerprint,
  validateLocalPublication
} from "../../apps/api/src/tournaments/localPublicationPolicy.js";
import { validateLocalTournamentCompletion } from "../../apps/api/src/tournaments/localManualTournament.js";
import { teamProfileService } from "../../apps/api/src/rosters/teamProfileService.js";

describe("Slice 1C ArenaScore Local Manual / 3x3 / Publication / OAuth recovery", () => {
  it("validates FIBA 3x3 defaults, target score outcomes, and officiating actions", () => {
    const parsed = localManualRulesSchema.parse(fiba3x3LocalDefaults);
    expect(localStarterCount(parsed)).toBe(3);
    expect(localScoreOptions(parsed)).toEqual([1, 2]);
    expect(localPersonalFoulLimitReached(parsed, 10)).toBe(false);
    expect(localPersonalFoulLimitReached({ personalFoulLimit: 5 }, 5)).toBe(true);

    // 3x3 target score 21 reached in regulation
    expect(
      localMatchOutcome(parsed, {
        periodType: "REGULATION",
        home: 21,
        away: 19,
        overtimeStartHome: null,
        overtimeStartAway: null
      })
    ).toEqual({ winner: "HOME", reason: "TARGET" });

    // 3x3 overtime target +2 reached
    expect(
      localMatchOutcome(parsed, {
        periodType: "OVERTIME",
        home: 18,
        away: 20,
        overtimeStartHome: 18,
        overtimeStartAway: 18
      })
    ).toEqual({ winner: "AWAY", reason: "OVERTIME_TARGET" });

    // Default FIBA 5v5 clock rules when no local override is passed
    expect(isAllowedShotClockReset(24000, undefined)).toBe(true);
    expect(isAllowedShotClockReset(14000, undefined)).toBe(true);
    expect(isAllowedShotClockReset(12000, undefined)).toBe(false);
    expect(isAllowedClockSet("game", 600000, undefined, 300000, "REGULATION")).toBe(true);

    const ftAction = localOfficiatingActionSchema.parse({
      kind: "AWARD",
      teamSide: "HOME",
      attempts: 2,
      possessionAfter: "AWAY",
      sourceFoulEventId: "evt-1"
    });
    expect(ftAction.kind).toBe("AWARD");
  });

  it("applies deterministic local ranking, completion, and publication policies", () => {
    const policy = parseLocalRankingPolicy(undefined);
    expect(policy).toEqual(["POINT_DIFFERENCE", "POINTS_FOR"]);

    const a = { wins: 2, pointDifferential: 12, pointsFor: 42 };
    const b = { wins: 2, pointDifferential: 8, pointsFor: 50 };
    expect(compareLocalRanking(a, b, policy)).toBeLessThan(0);
    expect(localRankingKey(a, policy)).toBe("[2,12,42]");

    expect(validateLocalTournamentCompletion("ACTIVE", ["FINISHED", "FINISHED"])).toEqual({
      ok: true
    });
    expect(validateLocalTournamentCompletion("ACTIVE", ["LIVE"]).ok).toBe(false);

    const validMatches = [
      {
        matchId: "m-1",
        ruleProfileId: "LOCAL_MANUAL_PILOT",
        homeTeamId: "t-1",
        awayTeamId: "t-2",
        homeName: "Alpha",
        awayName: "Beta",
        status: "FINISHED",
        homeScore: 21,
        awayScore: 18,
        projectionSeq: 12,
        streamSeq: 12
      }
    ];
    expect(validateLocalPublication("COMPLETED", validMatches)).toBeNull();
    expect(validateLocalPublication("ACTIVE", validMatches)).toContain("Complete the tournament");

    const fp1 = localPublicationFingerprint({ name: "3x3 Cup" }, validMatches);
    const fp2 = localPublicationFingerprint({ name: "3x3 Cup" }, validMatches);
    expect(fp1).toBe(fp2);
    expect(fp1).toHaveLength(64);
  });

  it("exposes social auth provider status and team profile defaults", async () => {
    teamProfileService._resetForTesting();
    expect(teamProfileService.listProfiles().length).toBeGreaterThanOrEqual(2);
    const updated = teamProfileService.updateProfile("team-home-dragons", { shortCode: "DRG" });
    expect(updated.shortCode).toBe("DRG");

    const mockPool = {
      query: vi.fn(async () => [[], []]),
      getConnection: vi.fn(),
      end: vi.fn(async () => undefined)
    } as unknown as Pool;
    const app = buildApiApp({ pool: mockPool });

    const providersRes = await app.inject({ method: "GET", url: "/api/v1/auth/providers" });
    expect(providersRes.statusCode).toBe(200);
    const providers = providersRes.json().data;
    expect(typeof providers.google).toBe("boolean");
    expect(typeof providers.line).toBe("boolean");
    expect(typeof providers.facebook).toBe("boolean");
    expect(typeof providers.devSocial).toBe("boolean");

    await app.close();
  });
});
