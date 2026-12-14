type CacheEntry<T> = {
  value: T;
  expiresAt: number;
};

const responseCache = new Map<string, CacheEntry<unknown>>();
const inFlightRequests = new Map<string, Promise<unknown>>();

export async function fetchPublicJsonCached<T>(
  url: string,
  ttlMs = 15_000,
  fetchImpl?: (input: string) => Promise<Response>
): Promise<T | null> {
  const now = Date.now();
  const cached = responseCache.get(url) as CacheEntry<T> | undefined;
  if (cached && cached.expiresAt > now) {
    return cached.value;
  }

  const existing = inFlightRequests.get(url) as Promise<T | null> | undefined;
  if (existing) {
    return existing;
  }

  const doFetch = fetchImpl ?? (typeof fetch === "function" ? (u: string) => fetch(u) : null);
  if (!doFetch) {
    return cached ? cached.value : null;
  }

  const request = (async (): Promise<T | null> => {
    try {
      const response = await doFetch(url);
      if (!response || !response.ok) {
        return cached ? cached.value : null;
      }
      const json = (await response.json()) as T;
      if (ttlMs > 0) {
        responseCache.set(url, {
          value: json,
          expiresAt: Date.now() + ttlMs
        });
      }
      return json;
    } catch {
      return cached ? cached.value : null;
    } finally {
      inFlightRequests.delete(url);
    }
  })();

  inFlightRequests.set(url, request);
  return request;
}

export function invalidatePublicApiCache(prefix?: string): void {
  if (!prefix) {
    responseCache.clear();
    return;
  }
  for (const key of Array.from(responseCache.keys())) {
    if (key.startsWith(prefix)) {
      responseCache.delete(key);
    }
  }
}

export function clearPublicApiCache(): void {
  responseCache.clear();
  inFlightRequests.clear();
}
