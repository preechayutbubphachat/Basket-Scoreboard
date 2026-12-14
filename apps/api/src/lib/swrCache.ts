/**
 * In-Memory Stale-While-Revalidate (SWR) TTL Cache with Single-Flight Lock,
 * Pool/Scope Isolation (via WeakMap), and Write-Through Invalidation for
 * multi-screen / multi-IP live scoreboards.
 */
type CacheEntry<T> = {
  payload: T;
  cachedAtMs: number;
};

type SwrStore = {
  cache: Map<string, CacheEntry<unknown>>;
  inFlight: Map<string, Promise<unknown>>;
};

const defaultStore: SwrStore = {
  cache: new Map<string, CacheEntry<unknown>>(),
  inFlight: new Map<string, Promise<unknown>>()
};

const scopedStores = new WeakMap<object, SwrStore>();

function resolveStore(scope?: object): SwrStore {
  if (!scope) {
    return defaultStore;
  }
  let store = scopedStores.get(scope);
  if (!store) {
    store = {
      cache: new Map<string, CacheEntry<unknown>>(),
      inFlight: new Map<string, Promise<unknown>>()
    };
    scopedStores.set(scope, store);
  }
  return store;
}

export function invalidateSwrCache(key?: string, scope?: object) {
  const store = resolveStore(scope);
  if (key) {
    store.cache.delete(key);
  } else {
    store.cache.clear();
  }
}

export function invalidateSwrKey(key: string, scope?: object) {
  invalidateSwrCache(key, scope);
}

export function clearSwrCache(scope?: object) {
  invalidateSwrCache(undefined, scope);
}

export function invalidateSwrPrefix(prefix: string, scope?: object) {
  const store = resolveStore(scope);
  for (const key of store.cache.keys()) {
    if (key.startsWith(prefix)) {
      store.cache.delete(key);
    }
  }
}

export function getSwrCacheStats(scope?: object) {
  const store = resolveStore(scope);
  return {
    entries: store.cache.size,
    inFlight: store.inFlight.size
  };
}

export async function getSwrCached<T>(
  key: string,
  compute: () => Promise<T>,
  opts: { ttlMs?: number; staleMaxMs?: number; scope?: object } = {}
): Promise<T> {
  const ttlMs = opts.ttlMs ?? 15_000;
  const staleMaxMs = opts.staleMaxMs ?? 120_000;
  const store = resolveStore(opts.scope);
  const now = Date.now();
  const entry = store.cache.get(key) as CacheEntry<T> | undefined;
  const ageMs = entry ? now - entry.cachedAtMs : Infinity;

  const refreshOnce = (): Promise<T> => {
    const existing = store.inFlight.get(key) as Promise<T> | undefined;
    if (existing) return existing;
    const promise = compute()
      .then((payload) => {
        if (payload !== undefined) {
          store.cache.set(key, { payload, cachedAtMs: Date.now() });
        }
        return payload;
      })
      .finally(() => {
        store.inFlight.delete(key);
      });
    store.inFlight.set(key, promise);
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
  opts: { includeTournamentLists?: boolean; scope?: object } = {}
) {
  invalidateSwrPrefix(`public:scoreboard:${matchId}`, opts.scope);
  invalidateSwrPrefix("public:display:", opts.scope);
  if (opts.includeTournamentLists) {
    invalidateSwrPrefix("public:tournaments", opts.scope);
    invalidateSwrPrefix("public:schedule:", opts.scope);
    invalidateSwrPrefix("public:standings:", opts.scope);
  }
}

export function invalidateTournamentPublicCaches(tournamentId?: string, scope?: object) {
  invalidateSwrPrefix("public:tournaments", scope);
  if (tournamentId) {
    invalidateSwrPrefix(`public:schedule:${tournamentId}`, scope);
    invalidateSwrPrefix(`public:standings:${tournamentId}`, scope);
  } else {
    invalidateSwrPrefix("public:schedule:", scope);
    invalidateSwrPrefix("public:standings:", scope);
  }
}
