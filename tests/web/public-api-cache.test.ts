import { beforeEach, describe, expect, test, vi } from "vitest";
import {
  clearPublicApiCache,
  fetchPublicJsonCached,
  invalidatePublicApiCache
} from "../../apps/web/src/lib/publicApiCache";

function makeJsonResponse(body: unknown, ok = true): Response {
  return {
    ok,
    json: async () => body
  } as unknown as Response;
}

describe("Set 2 Client Public API Cache (inFlight dedupe + TTL + invalidation)", () => {
  beforeEach(() => {
    clearPublicApiCache();
  });

  test("deduplicates concurrent inFlight requests for the same URL into a single fetch", async () => {
    let resolveFetch!: (res: Response) => void;
    const fetchMock = vi.fn(
      () =>
        new Promise<Response>((resolve) => {
          resolveFetch = resolve;
        })
    );

    const p1 = fetchPublicJsonCached<{ count: number }>("/api/v1/public/tournaments", 15_000, fetchMock);
    const p2 = fetchPublicJsonCached<{ count: number }>("/api/v1/public/tournaments", 15_000, fetchMock);
    const p3 = fetchPublicJsonCached<{ count: number }>("/api/v1/public/tournaments", 15_000, fetchMock);

    expect(fetchMock).toHaveBeenCalledTimes(1);

    resolveFetch(makeJsonResponse({ count: 7 }));
    const [r1, r2, r3] = await Promise.all([p1, p2, p3]);
    expect(r1).toEqual({ count: 7 });
    expect(r2).toEqual({ count: 7 });
    expect(r3).toEqual({ count: 7 });
  });

  test("serves cached response within TTL and refetches after prefix invalidation", async () => {
    let callNum = 0;
    const fetchMock = vi.fn(async (url: string) => {
      callNum += 1;
      return makeJsonResponse({ url, version: callNum });
    });

    const first = await fetchPublicJsonCached<{ url: string; version: number }>(
      "/api/v1/public/tournaments/t1/standings",
      30_000,
      fetchMock
    );
    const second = await fetchPublicJsonCached<{ url: string; version: number }>(
      "/api/v1/public/tournaments/t1/standings",
      30_000,
      fetchMock
    );
    expect(first).toEqual({ url: "/api/v1/public/tournaments/t1/standings", version: 1 });
    expect(second).toEqual({ url: "/api/v1/public/tournaments/t1/standings", version: 1 });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Unrelated prefix does not evict
    invalidatePublicApiCache("/api/v1/public/display");
    const stillCached = await fetchPublicJsonCached<{ url: string; version: number }>(
      "/api/v1/public/tournaments/t1/standings",
      30_000,
      fetchMock
    );
    expect(stillCached?.version).toBe(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Matching prefix evicts and triggers fresh fetch
    invalidatePublicApiCache("/api/v1/public/tournaments");
    const refreshed = await fetchPublicJsonCached<{ url: string; version: number }>(
      "/api/v1/public/tournaments/t1/standings",
      30_000,
      fetchMock
    );
    expect(refreshed?.version).toBe(2);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  test("falls back safely to null on network failure when cache is cold", async () => {
    const failingFetch = vi.fn(async () => {
      throw new Error("offline");
    });
    const result = await fetchPublicJsonCached("/api/v1/public/tournaments", 10_000, failingFetch);
    expect(result).toBeNull();
  });
});
