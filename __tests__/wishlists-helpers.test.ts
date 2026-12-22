import { describe, it, expect } from 'vitest';
import {
  filterGames,
  groupByFriend,
  sortGames,
  type FriendStatus,
  type WishGame,
} from '../lib/wishlists';

const game = (over: Partial<WishGame> & { appId: string }): WishGame => ({
  name: `Game ${over.appId}`,
  image: null,
  url: `https://store.steampowered.com/app/${over.appId}`,
  price: '$10.00',
  originalPrice: '$10.00',
  priceInCents: 1000,
  discountPercent: 0,
  comingSoon: false,
  owned: false,
  wantedBy: ['f1'],
  ...over,
});

const none = { ownedOnly: false, hideComingSoon: false };

describe('filterGames', () => {
  const games = [
    game({ appId: '1', owned: true }),
    game({ appId: '2', owned: false, comingSoon: true }),
    game({ appId: '3', owned: true, comingSoon: true }),
  ];

  it('owned-only keeps only owned games', () => {
    expect(
      filterGames(games, { ...none, ownedOnly: true }).map(g => g.appId)
    ).toEqual(['1', '3']);
  });

  it('hide-coming-soon removes unreleased games', () => {
    expect(
      filterGames(games, { ...none, hideComingSoon: true }).map(g => g.appId)
    ).toEqual(['1']);
  });

  it('combines both flags', () => {
    expect(
      filterGames(games, { ownedOnly: true, hideComingSoon: true }).map(
        g => g.appId
      )
    ).toEqual(['1']);
  });
});

describe('sortGames', () => {
  it('price sorts ascending with unpriced games last, without mutating', () => {
    const input = [
      game({ appId: 'a', priceInCents: null, price: null }),
      game({ appId: 'b', priceInCents: 500 }),
      game({ appId: 'c', priceInCents: 100 }),
    ];
    const snapshot = input.map(g => g.appId);
    expect(sortGames(input, 'price').map(g => g.appId)).toEqual(['c', 'b', 'a']);
    expect(input.map(g => g.appId)).toEqual(snapshot);
  });

  it('mostWanted orders by friends wanting it, ties by name', () => {
    const out = sortGames(
      [
        game({ appId: '1', name: 'Zed', wantedBy: ['a'] }),
        game({ appId: '2', name: 'Beta', wantedBy: ['a'] }),
        game({ appId: '3', name: 'Mid', wantedBy: ['a', 'b', 'c'] }),
      ],
      'mostWanted'
    );
    expect(out.map(g => g.appId)).toEqual(['3', '2', '1']);
  });

  it('discount orders biggest first', () => {
    const out = sortGames(
      [
        game({ appId: '1', discountPercent: 10 }),
        game({ appId: '2', discountPercent: 75 }),
      ],
      'discount'
    );
    expect(out.map(g => g.appId)).toEqual(['2', '1']);
  });

  it('name is case-insensitive and priority keeps input order', () => {
    const input = [
      game({ appId: '1', name: 'banana' }),
      game({ appId: '2', name: 'Apple' }),
    ];
    expect(sortGames(input, 'name').map(g => g.appId)).toEqual(['2', '1']);
    expect(sortGames(input, 'priority').map(g => g.appId)).toEqual(['1', '2']);
  });
});

describe('groupByFriend', () => {
  const games = [
    game({ appId: '1', owned: true }),
    game({ appId: '2' }),
    game({ appId: '3', comingSoon: true }),
  ];
  const statuses: FriendStatus[] = [
    { friendId: 'f1', visible: true, appIds: ['3', '1', '2', '999'] },
    { friendId: 'f2', visible: false, appIds: [] },
  ];

  it('keeps priority order and skips appIds with no game', () => {
    const out = groupByFriend(statuses, games, none, 'priority');
    expect(out[0].games.map(g => g.appId)).toEqual(['3', '1', '2']);
  });

  it('returns invisible friends with no games, in input order', () => {
    const out = groupByFriend(statuses, games, none, 'priority');
    expect(out.map(f => f.friendId)).toEqual(['f1', 'f2']);
    expect(out[1]).toEqual({ friendId: 'f2', visible: false, games: [] });
  });

  it('applies filters per friend', () => {
    const out = groupByFriend(
      statuses,
      games,
      { ownedOnly: true, hideComingSoon: true },
      'priority'
    );
    expect(out[0].games.map(g => g.appId)).toEqual(['1']);
  });
});
