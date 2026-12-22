import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('axios', () => ({ default: { get: vi.fn() } }));
vi.mock('../lib/auth', () => ({
  requireUser: vi.fn(),
  forbidden: (message: string) => new Error(message),
}));
vi.mock('../lib/similar/library', () => ({ fetchOwnedGames: vi.fn() }));

import axios from 'axios';
import { requireUser } from '../lib/auth';
import { clearHttpCache } from '../lib/http';
import { fetchOwnedGames } from '../lib/similar/library';
import { clearWishlistCache, getFriendWishlists } from '../graphql/resolvers/wishlist';

const get = vi.mocked(axios.get);
const me = vi.mocked(requireUser);
const owned = vi.mocked(fetchOwnedGames);

type Item = { appid: number; priority?: number; date_added?: number };
let friends: string[];
let wishlists: Record<string, Item[] | null | 'throw'>;
let details: Record<string, Record<string, unknown>>;

const run = (friendIds: string[]) =>
  (getFriendWishlists as any)({}, { friendIds }, {}, {}) as Promise<any>;

const urls = () => get.mock.calls.map(([u]) => String(u));
const callsTo = (part: string) => urls().filter(u => u.includes(part));
const idsOf = (url: string) =>
  (JSON.parse(new URL(url).searchParams.get('input_json')!).ids as any[]).map(
    i => i.appid
  );

beforeEach(() => {
  clearHttpCache();
  clearWishlistCache();
  friends = ['222', '333'];
  wishlists = {};
  details = {};
  get.mockReset();
  me.mockReset().mockResolvedValue({ id: 'u1', steamId: '111' } as any);
  owned.mockReset().mockResolvedValue([]);
  get.mockImplementation(async (url: string) => {
    if (url.includes('GetFriendList')) {
      return {
        data: { friendslist: { friends: friends.map(steamid => ({ steamid })) } },
      };
    }
    if (url.includes('GetWishlist')) {
      const id = new URL(url).searchParams.get('steamid')!;
      const w = wishlists[id];
      if (w === 'throw') throw new Error('boom');
      return {
        data: JSON.stringify(w ? { response: { items: w } } : { response: {} }),
      };
    }
    if (url.includes('GetItems')) {
      const store_items = idsOf(url)
        .filter(id => details[id])
        .map(id => ({ appid: id, ...details[id] }));
      return { data: JSON.stringify({ response: { store_items } }) };
    }
    throw new Error(`unexpected url ${url}`);
  });
});

const named = (name: string, extra: Record<string, unknown> = {}) => ({
  name,
  ...extra,
});

describe('getFriendWishlists authorization and input', () => {
  it('rejects when signed out and makes no Steam calls', async () => {
    me.mockRejectedValue(new Error('UNAUTHENTICATED'));
    await expect(run(['222'])).rejects.toThrow('UNAUTHENTICATED');
    expect(get).not.toHaveBeenCalled();
  });

  it('rejects a friend id that is not a Steam friend and fetches no wishlists', async () => {
    await expect(run(['222', '999'])).rejects.toThrow(/friends/i);
    expect(callsTo('GetWishlist')).toEqual([]);
  });

  it('rejects more than 30 friends before any Steam call', async () => {
    const many = Array.from({ length: 31 }, (_, i) => String(1000 + i));
    await expect(run(many)).rejects.toThrow(/at most 30/i);
    expect(get).not.toHaveBeenCalled();
  });

  it("drops the user's own id and duplicate ids", async () => {
    wishlists['222'] = [{ appid: 10 }];
    details['10'] = named('Ten');
    await run(['111', '222', '222']);
    const fetched = callsTo('GetWishlist').map(u =>
      new URL(u).searchParams.get('steamid')
    );
    expect(fetched).toEqual(['222']);
  });

  it('returns empty lists and makes no calls for an empty friendIds', async () => {
    const out = await run([]);
    expect(out).toEqual({
      friends: [],
      games: [],
      ownedKnown: false,
      detailsIncomplete: false,
    });
    expect(get).not.toHaveBeenCalled();
    expect(owned).not.toHaveBeenCalled();
  });
});

describe('getFriendWishlists data', () => {
  it('marks empty or failing wishlists visible: false without failing the others', async () => {
    friends = ['222', '333', '444'];
    wishlists = { '222': null, '333': 'throw', '444': [{ appid: 10 }] };
    details['10'] = named('Ten');
    const out = await run(['222', '333', '444']);
    expect(out.friends).toEqual([
      { friendId: '222', visible: false, appIds: [] },
      { friendId: '333', visible: false, appIds: [] },
      { friendId: '444', visible: true, appIds: ['10'] },
    ]);
    expect(out.games.map((g: any) => g.appId)).toEqual(['10']);
  });

  it('makes no detail calls when every friend is invisible', async () => {
    wishlists = { '222': null, '333': [] };
    const out = await run(['222', '333']);
    expect(out.games).toEqual([]);
    expect(callsTo('GetItems')).toEqual([]);
  });

  it('merges a game wanted by two friends once, with wantedBy listing both', async () => {
    wishlists = { '222': [{ appid: 10 }], '333': [{ appid: 10 }, { appid: 20 }] };
    details = { '10': named('Ten'), '20': named('Twenty') };
    const out = await run(['222', '333']);
    const ten = out.games.find((g: any) => g.appId === '10');
    expect(out.games).toHaveLength(2);
    expect([...ten.wantedBy].sort()).toEqual(['222', '333']);
  });

  it('orders each friend\'s appIds by priority, then newest added', async () => {
    wishlists['222'] = [
      { appid: 10, priority: 0, date_added: 100 },
      { appid: 20, priority: 2, date_added: 1 },
      { appid: 30, priority: 1, date_added: 1 },
      { appid: 40, priority: 0, date_added: 200 },
    ];
    for (const id of ['10', '20', '30', '40']) details[id] = named(`G${id}`);
    const out = await run(['222']);
    expect(out.friends[0].appIds).toEqual(['30', '20', '40', '10']);
  });

  it('drops an appid the details call omits from games and from appIds', async () => {
    wishlists['222'] = [{ appid: 10 }, { appid: 99 }];
    details['10'] = named('Ten');
    const out = await run(['222']);
    expect(out.games.map((g: any) => g.appId)).toEqual(['10']);
    expect(out.friends[0].appIds).toEqual(['10']);
  });

  it('fetches details in batches of 100', async () => {
    wishlists['222'] = Array.from({ length: 150 }, (_, i) => ({ appid: i + 1 }));
    for (let i = 1; i <= 150; i++) details[String(i)] = named(`G${i}`);
    const out = await run(['222']);
    const batches = callsTo('GetItems').map(u => idsOf(u).length);
    expect(batches).toEqual([100, 50]);
    expect(out.games).toHaveLength(150);
  });

  it('maps price, original price, discount, cents, coming soon, free and unpriced', async () => {
    wishlists['222'] = [{ appid: 1 }, { appid: 2 }, { appid: 3 }, { appid: 4 }];
    details = {
      '1': named('Sale', {
        best_purchase_option: {
          formatted_final_price: '$4.99',
          formatted_original_price: '$9.99',
          final_price_in_cents: '499',
          discount_pct: 50,
        },
      }),
      '2': named('Free One', { is_free: true }),
      '3': named('Soon', { is_coming_soon: true }),
      '4': named('Unpriced'),
    };
    const out = await run(['222']);
    const by = (id: string) => out.games.find((g: any) => g.appId === id);
    expect(by('1')).toMatchObject({
      name: 'Sale',
      price: '$4.99',
      originalPrice: '$9.99',
      priceInCents: 499,
      discountPercent: 50,
      comingSoon: false,
      image: 'https://cdn.akamai.steamstatic.com/steam/apps/1/header.jpg',
      url: 'https://store.steampowered.com/app/1',
    });
    expect(by('2')).toMatchObject({ price: 'Free', priceInCents: 0, discountPercent: 0 });
    expect(by('3').comingSoon).toBe(true);
    expect(by('4')).toMatchObject({ price: null, priceInCents: null, discountPercent: 0 });
  });

  it("sets owned from the user's library and ownedKnown true", async () => {
    wishlists['222'] = [{ appid: 10 }, { appid: 20 }];
    details = { '10': named('Ten'), '20': named('Twenty') };
    owned.mockResolvedValue([{ id: '10', name: 'Ten', image: '', playtime: 0 }]);
    const out = await run(['222']);
    expect(out.ownedKnown).toBe(true);
    expect(out.games.find((g: any) => g.appId === '10').owned).toBe(true);
    expect(out.games.find((g: any) => g.appId === '20').owned).toBe(false);
  });

  it.each([
    ['is empty', () => owned.mockResolvedValue([])],
    ['throws', () => owned.mockRejectedValue(new Error('private'))],
  ])('sets ownedKnown false and owned false everywhere when the library %s', async (_n, arrange) => {
    wishlists['222'] = [{ appid: 10 }];
    details['10'] = named('Ten');
    arrange();
    const out = await run(['222']);
    expect(out.ownedKnown).toBe(false);
    expect(out.games.every((g: any) => g.owned === false)).toBe(true);
  });
});

describe('getFriendWishlists fix pass (review findings)', () => {
  it('uses the header asset path Steam provides, with the legacy path as fallback', async () => {
    wishlists['222'] = [{ appid: 1 }, { appid: 2 }];
    details = {
      '1': named('Hashed', {
        assets: {
          asset_url_format: 'steam/apps/1/${FILENAME}?t=99',
          header: 'abc123/header.jpg',
        },
      }),
      '2': named('Plain'),
    };
    const out = await run(['222']);
    const by = (id: string) => out.games.find((g: any) => g.appId === id);
    expect(by('1').image).toBe(
      'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/1/abc123/header.jpg?t=99'
    );
    expect(by('2').image).toBe(
      'https://cdn.akamai.steamstatic.com/steam/apps/2/header.jpg'
    );
    expect(JSON.parse(new URL(callsTo('GetItems')[0]).searchParams.get('input_json')!).data_request.include_assets).toBe(true);
  });

  it('caps each friend at 500 wishlist items, keeping the highest priority', async () => {
    wishlists['222'] = Array.from({ length: 600 }, (_, i) => ({ appid: i + 1, priority: i + 1 }));
    for (let i = 1; i <= 600; i++) details[String(i)] = named(`G${i}`);
    const out = await run(['222']);
    expect(out.friends[0].appIds).toHaveLength(500);
    expect(out.friends[0].appIds[0]).toBe('1');
    expect(out.friends[0].appIds[499]).toBe('500');
  });

  it('caps total unique games at 3000 so one request cannot fan out without bound', async () => {
    friends = ['a1', 'a2', 'a3', 'a4', 'a5', 'a6', 'a7'];
    friends.forEach((f, n) => {
      wishlists[f] = Array.from({ length: 500 }, (_, i) => ({ appid: n * 500 + i + 1 }));
    });
    for (let i = 1; i <= 3500; i++) details[String(i)] = named(`G${i}`);
    const out = await run(friends);
    expect(out.games).toHaveLength(3000);
    expect(callsTo('GetItems')).toHaveLength(30);
  });

  it('throws when every details batch fails instead of returning an empty result', async () => {
    wishlists['222'] = [{ appid: 10 }];
    details['10'] = named('Ten');
    const base = get.getMockImplementation()!;
    get.mockImplementation(async (url: string, ...rest: unknown[]) => {
      if (url.includes('GetItems')) throw new Error('429');
      return (base as any)(url, ...rest);
    });
    await expect(run(['222'])).rejects.toThrow(/unavailable/i);
  });

  it('flags detailsIncomplete when only some details batches fail', async () => {
    wishlists['222'] = Array.from({ length: 150 }, (_, i) => ({ appid: i + 1 }));
    for (let i = 1; i <= 150; i++) details[String(i)] = named(`G${i}`);
    const base = get.getMockImplementation()!;
    let itemCalls = 0;
    get.mockImplementation(async (url: string, ...rest: unknown[]) => {
      if (url.includes('GetItems') && ++itemCalls === 2) throw new Error('boom');
      return (base as any)(url, ...rest);
    });
    const out = await run(['222']);
    expect(out.games).toHaveLength(100);
    expect(out.detailsIncomplete).toBe(true);
  });

  it('reports detailsIncomplete false when everything loads', async () => {
    wishlists['222'] = [{ appid: 10 }];
    details['10'] = named('Ten');
    expect((await run(['222'])).detailsIncomplete).toBe(false);
  });

  it('serves repeat searches from cache and only fetches new games\' details', async () => {
    wishlists = { '222': [{ appid: 10 }], '333': [{ appid: 10 }, { appid: 20 }] };
    details = { '10': named('Ten'), '20': named('Twenty') };
    await run(['222']);
    await run(['222']);
    expect(callsTo('GetItems')).toHaveLength(1);
    expect(callsTo('GetWishlist')).toHaveLength(1);
    await run(['222', '333']);
    const calls = callsTo('GetItems');
    expect(calls).toHaveLength(2);
    expect(idsOf(calls[1])).toEqual([20]);
  });
});
