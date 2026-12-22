import { describe, it, expect } from 'vitest';
import { clientIp, createRateLimiter } from '../lib/rate-limit';

describe('rate limiter', () => {
  it('allows up to the limit then blocks', () => {
    const check = createRateLimiter(3, 1000);
    expect([1, 2, 3].map(() => check('a', 0).allowed)).toEqual([true, true, true]);
    const blocked = check('a', 0);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBe(1);
  });

  it('tracks keys independently', () => {
    const check = createRateLimiter(1, 1000);
    expect(check('a', 0).allowed).toBe(true);
    expect(check('b', 0).allowed).toBe(true);
    expect(check('a', 0).allowed).toBe(false);
  });

  it('resets after the window', () => {
    const check = createRateLimiter(1, 1000);
    check('a', 0);
    expect(check('a', 500).allowed).toBe(false);
    expect(check('a', 1000).allowed).toBe(true);
  });

  it('reports remaining requests', () => {
    const check = createRateLimiter(3, 1000);
    expect(check('a', 0).remaining).toBe(2);
    expect(check('a', 0).remaining).toBe(1);
  });
});

describe('clientIp', () => {
  it('prefers the first x-forwarded-for entry', () => {
    expect(clientIp({ headers: { 'x-forwarded-for': '1.2.3.4, 10.0.0.1' } })).toBe('1.2.3.4');
  });
  it('falls back to the socket address', () => {
    expect(clientIp({ headers: {}, socket: { remoteAddress: '9.9.9.9' } })).toBe('9.9.9.9');
  });
  it('never returns an empty key', () => {
    expect(clientIp({ headers: {} })).toBe('unknown');
  });
});
