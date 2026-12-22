import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('axios', () => ({ default: { get: vi.fn() } }));
vi.mock('../lib/auth', () => ({
  requireUser: vi.fn(),
  forbidden: (message: string) => new Error(message),
}));
vi.mock('../lib/prisma', () => ({
  default: {
    user: { findUnique: vi.fn() },
    game: { findFirst: vi.fn(), create: vi.fn(), update: vi.fn() },
    bundle: { findFirst: vi.fn(), create: vi.fn(), update: vi.fn() },
    userBundle: { findFirst: vi.fn(), create: vi.fn() },
  },
}));
vi.mock('../lib/similar/library', () => ({ fetchOwnedGames: vi.fn() }));

import axios from 'axios';
import { requireUser } from '../lib/auth';
import prisma from '../lib/prisma';
import { fetchOwnedGames } from '../lib/similar/library';
import {
  getMyBundles,
  getUserBundles,
  updateUserBundles,
  updateUserGameBundle,
} from '../graphql/resolvers/bundle';
import { getMyFriends, getSharedGames } from '../graphql/resolvers/friend';
import { getMyLibrary } from '../graphql/resolvers/library';

const me = vi.mocked(requireUser);
const ctx = { req: {}, res: {} };
const call = (fn: unknown, args: Record<string, unknown> = {}) =>
  (fn as (...a: unknown[]) => Promise<unknown>)({}, args, ctx, {});

const operations: [string, unknown, Record<string, unknown>][] = [
  ['getMyLibrary', getMyLibrary, {}],
  ['getMyFriends', getMyFriends, {}],
  ['getMyBundles', getMyBundles, {}],
  ['getUserBundles', getUserBundles, {}],
  ['updateUserBundles', updateUserBundles, {}],
  ['updateUserGameBundle', updateUserGameBundle, { gameName: 'Portal' }],
  ['getSharedGames', getSharedGames, { friendIds: ['222'] }],
];

beforeEach(() => {
  vi.mocked(axios.get).mockReset();
  vi.mocked(fetchOwnedGames).mockReset().mockResolvedValue([]);
  const user = (prisma as any).user.findUnique as ReturnType<typeof vi.fn>;
  user.mockReset().mockResolvedValue({ userBundles: [] });
  me.mockReset().mockResolvedValue({ id: 'u1', steamId: '76561100000000001' } as any);
});

describe.each(operations)('%s requires a signed-in user', (_name, fn, args) => {
  it('rejects and touches nothing when signed out', async () => {
    me.mockRejectedValue(new Error('UNAUTHENTICATED'));
    await expect(call(fn, args)).rejects.toThrow('UNAUTHENTICATED');
    expect(axios.get).not.toHaveBeenCalled();
    expect(fetchOwnedGames).not.toHaveBeenCalled();
    expect((prisma as any).user.findUnique).not.toHaveBeenCalled();
    expect((prisma as any).userBundle.create).not.toHaveBeenCalled();
  });
});

describe('data is scoped to the session user, not client input', () => {
  it('getMyLibrary reads the session user\'s library even if a steamId is sent', async () => {
    await call(getMyLibrary, { steamId: '76561199999999999' });
    expect(fetchOwnedGames).toHaveBeenCalledWith('76561100000000001');
  });

  it('getUserBundles looks up the session user by id', async () => {
    await call(getUserBundles, { steamId: '76561199999999999' });
    expect((prisma as any).user.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'u1' } })
    );
  });
});
