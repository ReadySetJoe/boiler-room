import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('axios', () => ({ default: { get: vi.fn() } }));
vi.mock('../../lib/auth', () => ({
  requireUser: vi.fn(),
  forbidden: (message: string) => new Error(message),
}));

import axios from 'axios';
import { requireUser } from '../../lib/auth';
import { getSharedGames } from '../../graphql/resolvers/friend';

const get = vi.mocked(axios.get);
const me = vi.mocked(requireUser);

const libraries: Record<
  string,
  { appid: number; name: string; img_icon_url: string }[]
> = {
  '111': [
    { appid: 10, name: 'Both', img_icon_url: 'x' },
    { appid: 20, name: 'OnlyMe', img_icon_url: 'y' },
  ],
  '222': [{ appid: 10, name: 'Both', img_icon_url: 'x' }],
};

const players = [
  { steamid: '111', personaname: 'Me', avatar: 'avatar-me.jpg' },
  { steamid: '222', personaname: 'Buddy', avatar: 'avatar-buddy.jpg' },
];

// '111' is the signed-in user; '222' is their only Steam friend.
const run = (friendIds: string[]) =>
  (getSharedGames as any)({}, { friendIds }, {}, {}) as Promise<any[]>;

const libraryRequests = () =>
  get.mock.calls
    .map(([u]) => String(u))
    .filter(u => u.includes('GetOwnedGames'))
    .map(u => new URL(u).searchParams.get('steamid'));

beforeEach(() => {
  get.mockReset();
  me.mockReset().mockResolvedValue({ id: 'u1', steamId: '111' } as any);
  get.mockImplementation(async (url: string) => {
    if (url.includes('GetFriendList')) {
      return { data: { friendslist: { friends: [{ steamid: '222' }] } } };
    }
    if (url.includes('GetOwnedGames')) {
      const id = new URL(url).searchParams.get('steamid')!;
      return { data: { response: { games: libraries[id] } } };
    }
    if (url.includes('GetPlayerSummaries')) {
      return { data: { response: { players } } };
    }
    throw new Error(`unexpected url ${url}`);
  });
});

describe('getSharedGames', () => {
  it('returns each owning friend with their name and avatar', async () => {
    const out = await run(['222']);
    const both = out.find(s => s.game.name === 'Both');
    expect(both.friends).toEqual([
      { id: '111', name: 'Me', avatar: 'avatar-me.jpg' },
      { id: '222', name: 'Buddy', avatar: 'avatar-buddy.jpg' },
    ]);
    const onlyMe = out.find(s => s.game.name === 'OnlyMe');
    expect(onlyMe.friends).toEqual([
      { id: '111', name: 'Me', avatar: 'avatar-me.jpg' },
    ]);
  });

  it('asks Steam for all player summaries in one request', async () => {
    await run(['222']);
    const summaryCalls = get.mock.calls.filter(([u]) =>
      String(u).includes('GetPlayerSummaries')
    );
    expect(summaryCalls).toHaveLength(1);
    expect(String(summaryCalls[0][0])).toContain('steamids=111,222');
  });

  it('still returns the friend (name and avatar null) when Steam has no summary for them', async () => {
    get.mockImplementation(async (url: string) => {
      if (url.includes('GetFriendList')) {
        return { data: { friendslist: { friends: [{ steamid: '222' }] } } };
      }
      if (url.includes('GetOwnedGames')) {
        const id = new URL(url).searchParams.get('steamid')!;
        return { data: { response: { games: libraries[id] } } };
      }
      return { data: { response: { players: [players[0]] } } };
    });
    const out = await run(['222']);
    const both = out.find(s => s.game.name === 'Both');
    expect(both.friends[1]).toEqual({ id: '222', name: null, avatar: null });
  });
});

describe('getSharedGames artwork', () => {
  it('uses store header art over HTTPS, like Recommendations', async () => {
    const out = await run(['222']);
    const both = out.find(s => s.game.name === 'Both');
    expect(both.game.image).toBe(
      'https://cdn.akamai.steamstatic.com/steam/apps/10/header.jpg'
    );
    expect(both.game.url).toBe('https://store.steampowered.com/app/10');
  });
});

describe('getSharedGames authorization', () => {
  it('always includes the signed-in user and ignores a spoofed self id', async () => {
    await run(['111', '222', '222']);
    expect(libraryRequests().sort()).toEqual(['111', '222']);
  });

  it("refuses ids that are not the user's Steam friends, without fetching them", async () => {
    await expect(run(['222', '999'])).rejects.toThrow(/friends/i);
    expect(libraryRequests()).toEqual([]);
  });

  it('caps how many friends can be compared at once', async () => {
    const many = Array.from({ length: 21 }, (_, i) => String(1000 + i));
    await expect(run(many)).rejects.toThrow(/at most 20/i);
    expect(get).not.toHaveBeenCalled();
  });

  it('does no Steam lookups when signed out', async () => {
    me.mockRejectedValue(new Error('UNAUTHENTICATED'));
    await expect(run(['222'])).rejects.toThrow('UNAUTHENTICATED');
    expect(get).not.toHaveBeenCalled();
  });
});
