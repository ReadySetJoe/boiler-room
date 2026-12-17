import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('axios', () => ({ default: { get: vi.fn() } }));

import axios from 'axios';
import { getSharedGames } from '../../graphql/resolvers/friend';

const get = vi.mocked(axios.get);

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

const run = (steamIds: string[]) =>
  (getSharedGames as any)({}, { steamIds }, {}, {}) as Promise<any[]>;

beforeEach(() => {
  get.mockReset();
  get.mockImplementation(async (url: string) => {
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
    const out = await run(['111', '222']);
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
    await run(['111', '222']);
    const summaryCalls = get.mock.calls.filter(([u]) =>
      String(u).includes('GetPlayerSummaries')
    );
    expect(summaryCalls).toHaveLength(1);
    expect(String(summaryCalls[0][0])).toContain('steamids=111,222');
  });

  it('still returns the friend (name and avatar null) when Steam has no summary for them', async () => {
    get.mockImplementation(async (url: string) => {
      if (url.includes('GetOwnedGames')) {
        const id = new URL(url).searchParams.get('steamid')!;
        return { data: { response: { games: libraries[id] } } };
      }
      return { data: { response: { players: [players[0]] } } };
    });
    const out = await run(['111', '222']);
    const both = out.find(s => s.game.name === 'Both');
    expect(both.friends[1]).toEqual({ id: '222', name: null, avatar: null });
  });
});
