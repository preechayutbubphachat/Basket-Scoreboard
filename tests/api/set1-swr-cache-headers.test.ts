import { describe, expect, test, vi } from "vitest";
import { buildApiApp } from "../../apps/api/src/app";
import {
  clearSwrCache,
  getSwrCached,
  invalidateMatchPublicCaches,
  invalidateSwrPrefix
} from "../../apps/api/src/lib/swrCache";

describe("Set 1 Backend SWR Cache Pool Isolation & Public Cache-Control Headers", () => {
  test("isolates SWR cache entries by WeakMap scope so separate pool instances never bleed", async () => {
    const poolA = { id: "pool-a" };
    const poolB = { id: "pool-b" };

    const computeA = vi.fn(async () => ({ source: "A", score: 10 }));
    const computeB = vi.fn(async () => ({ source: "B", score: 99 }));

    const resA1 = await getSwrCached("public:scoreboard:m-1", computeA, { ttlMs: 10_000, scope: poolA });
    const resA2 = await getSwrCached("public:scoreboard:m-1", computeA, { ttlMs: 10_000, scope: poolA });
    const resB1 = await getSwrCached("public:scoreboard:m-1", computeB, { ttlMs: 10_000, scope: poolB });

    expect(resA1).toEqual({ source: "A", score: 10 });
    expect(resA2).toEqual({ source: "A", score: 10 });
    expect(resB1).toEqual({ source: "B", score: 99 });
    expect(computeA).toHaveBeenCalledTimes(1);
    expect(computeB).toHaveBeenCalledTimes(1);

    // Invalidating poolA does not affect poolB
    invalidateMatchPublicCaches("m-1", { includeTournamentLists: true, scope: poolA });
    const resB2 = await getSwrCached("public:scoreboard:m-1", computeB, { ttlMs: 10_000, scope: poolB });
    expect(resB2).toEqual({ source: "B", score: 99 });
    expect(computeB).toHaveBeenCalledTimes(1);

    const resA3 = await getSwrCached("public:scoreboard:m-1", computeA, { ttlMs: 10_000, scope: poolA });
    expect(resA3).toEqual({ source: "A", score: 10 });
    expect(computeA).toHaveBeenCalledTimes(2);

    invalidateSwrPrefix("public:", poolB);
    clearSwrCache(poolA);
  });

  test("sets public Cache-Control on public tournament endpoints, serves 2nd read from SWR cache, and NEVER caches admin endpoints", async () => {
    const queryMock = vi.fn(async () => [[]]);
    const pool = { query: queryMock } as never;
    const app = buildApiApp({ pool });
    try {
      const publicRes1 = await app.inject({
        method: "GET",
        url: "/api/v1/public/tournaments"
      });
      expect(publicRes1.statusCode).toBe(200);
      expect(publicRes1.headers["cache-control"]).toBe("public, max-age=15, stale-while-revalidate=60");
      const callsAfterFirst = queryMock.mock.calls.length;
      expect(callsAfterFirst).toBeGreaterThan(0);

      // Second read within TTL must hit SWR cache without additional DB queries
      const publicRes2 = await app.inject({
        method: "GET",
        url: "/api/v1/public/tournaments"
      });
      expect(publicRes2.statusCode).toBe(200);
      expect(publicRes2.headers["cache-control"]).toBe("public, max-age=15, stale-while-revalidate=60");
      expect(queryMock.mock.calls.length).toBe(callsAfterFirst);

      // Admin endpoint must NEVER get public Cache-Control
      const adminRes = await app.inject({
        method: "GET",
        url: "/api/v1/admin/audit-logs"
      });
      expect(adminRes.statusCode).toBe(401);
      expect(String(adminRes.headers["cache-control"] ?? "")).not.toContain("public");
    } finally {
      await app.close();
    }
  });
});
