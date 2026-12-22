import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('axios', () => ({ default: { get: vi.fn() } }));

import axios from 'axios';
import { cachedGet, cachedGetJson, clearHttpCache } from '../lib/http';

const get = vi.mocked(axios.get);

beforeEach(() => {
  get.mockReset();
  clearHttpCache();
});

describe('cachedGet', () => {
  it('serves repeat requests from the cache', async () => {
    get.mockResolvedValue({ data: '<html>' });
    await cachedGet('https://x/1');
    const second = await cachedGet('https://x/1');
    expect(second.data).toBe('<html>');
    expect(get).toHaveBeenCalledTimes(1);
  });

  it('shares one request between concurrent callers', async () => {
    get.mockResolvedValue({ data: 'a' });
    await Promise.all([cachedGet('https://x/2'), cachedGet('https://x/2')]);
    expect(get).toHaveBeenCalledTimes(1);
  });

  it('does not cache failures', async () => {
    get.mockRejectedValueOnce(new Error('429'));
    await expect(cachedGet('https://x/3')).rejects.toThrow('429');
    get.mockResolvedValueOnce({ data: 'ok' });
    expect((await cachedGet('https://x/3')).data).toBe('ok');
  });

  it('expires entries after a custom ttl', async () => {
    vi.useFakeTimers();
    try {
      get.mockResolvedValue({ data: 'a' });
      await cachedGet('https://x/ttl', 1000);
      vi.advanceTimersByTime(1001);
      await cachedGet('https://x/ttl', 1000);
      expect(get).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('cachedGetJson', () => {
  it('parses a string body', async () => {
    get.mockResolvedValue({ data: '{"a":1}' });
    expect(await cachedGetJson<{ a: number }>('https://x/j1')).toEqual({ a: 1 });
  });

  it('passes through an object body', async () => {
    get.mockResolvedValue({ data: { a: 2 } });
    expect(await cachedGetJson<{ a: number }>('https://x/j2')).toEqual({ a: 2 });
  });
});
