import axios from 'axios';

// Steam's store throttles aggressively (429/403) and the scrapers re-request
// the same pages constantly (e.g. the same game across scans). Cache responses
// briefly and share in-flight requests.

const TTL_MS = 10 * 60 * 1000;
const MAX_ENTRIES = 500;
const TIMEOUT_MS = 10_000;

const cache = new Map<string, { expires: number; data: string }>();
const inflight = new Map<string, Promise<string>>();

export async function cachedGet(
  url: string,
  ttlMs: number = TTL_MS
): Promise<{ data: string }> {
  const hit = cache.get(url);
  if (hit && hit.expires > Date.now()) return { data: hit.data };

  let pending = inflight.get(url);
  if (!pending) {
    pending = axios
      .get<string>(url, { timeout: TIMEOUT_MS, responseType: 'text' })
      .then(res => {
        if (cache.size >= MAX_ENTRIES) {
          // Maps iterate in insertion order, so this drops the oldest entry.
          const oldest = cache.keys().next().value;
          if (oldest !== undefined) cache.delete(oldest);
        }
        cache.set(url, { expires: Date.now() + ttlMs, data: res.data });
        return res.data;
      })
      .finally(() => inflight.delete(url));
    inflight.set(url, pending);
  }

  return { data: await pending };
}

/** Like cachedGet, but returns the parsed JSON body. */
export async function cachedGetJson<T>(
  url: string,
  ttlMs: number = TTL_MS
): Promise<T> {
  const { data } = await cachedGet(url, ttlMs);
  return (typeof data === 'string' ? JSON.parse(data) : data) as T;
}

export function clearHttpCache() {
  cache.clear();
  inflight.clear();
}
