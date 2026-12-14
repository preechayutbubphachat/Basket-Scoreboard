/**
 * In-Memory Stale-While-Revalidate (SWR) TTL Cache with Single-Flight Lock
 * and Write-Through Invalidation for multi-screen / multi-IP live scoreboards.
 */
type CacheEntry<T> = {
  payload: T;
  cachedAtMs: number;
};

const cache = new Map<string, CacheEntry<unknown>>();
const inFlight = new Map<string, Promise<unknown>>();

export function invalidateSwrCache(key?: string) {
  if (key) {
    cache.delete(key);
  } else {
    cache.clear();
  }
}

export function invalidateSwrPrefix(prefix: string) {
  for (const key of cache.keys()) {
    if (key.startsWith(prefix)) {
      cache.delete(key);
    }
  }
}

export function getSwrCacheStats() {
  return {
    entries: cache.size,
    inFlight: inFlight.size
  };
}

export async function getSwrCached<T>(
  key: string,
  compute: () => Promise<T>,
  opts: { ttlMs?: number; staleMaxMs?: number } = {}
): Promise<T> {
  const ttlMs = opts.ttlMs ?? 15_000;
  const staleMaxMs = opts.staleMaxMs ?? 120_000;
  const now = Date.now();
  const entry = cache.get(key) as CacheEntry<T> | undefined;
  const ageMs = entry ? now - entry.cachedAtMs : Infinity;

  const refreshOnce = (): Promise<T> => {
    const existing = inFlight.get(key) as Promise<T> | undefined;
    if (existing) return existing;
    const promise = compute()
      .then((payload) => {
        if (payload !== undefined) {
          cache.set(key, { payload, cachedAtMs: Date.now() });
        }
        return payload;
      })
      .finally(() => {
        inFlight.delete(key);
      });
    inFlight.set(key, promise);
    return promise;
  };

  if (entry && ageMs < ttlMs) {
    return entry.payload;
  }

  if (entry && ageMs < staleMaxMs) {
    void refreshOnce().catch(() => {
      // Keep last good cached entry intact on transient compute failure
    });
    return entry.payload;
  }

  return refreshOnce();
}

export function invalidateMatchPublicCaches(
  matchId: string,
  opts: { includeTournamentLists?: boolean } = {}
) {
  invalidateSwrPrefix(`public:scoreboard:${matchId}:`);
  invalidateSwrPrefix("public:display:");
  if (opts.includeTournamentLists) {
    invalidateSwrPrefix("public:tournaments");
    invalidateSwrPrefix("public:schedule:");
    invalidateSwrPrefix("public:standings:");
  }
}
