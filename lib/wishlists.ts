// Pure view logic for the wishlists page: no React, no generated types.

export interface WishGame {
  appId: string;
  name: string;
  image: string | null;
  url: string;
  price: string | null;
  originalPrice: string | null;
  priceInCents: number | null;
  discountPercent: number;
  comingSoon: boolean;
  owned: boolean;
  wantedBy: string[];
}

export interface FriendStatus {
  friendId: string;
  visible: boolean;
  appIds: string[];
}

export type SortKey = 'priority' | 'mostWanted' | 'discount' | 'price' | 'name';

export interface GameFilters {
  ownedOnly: boolean;
  hideComingSoon: boolean;
}

export function filterGames(games: WishGame[], f: GameFilters): WishGame[] {
  return games.filter(
    g => (!f.ownedOnly || g.owned) && (!f.hideComingSoon || !g.comingSoon)
  );
}

const byName = (a: WishGame, b: WishGame) =>
  a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });

export function sortGames(games: WishGame[], key: SortKey): WishGame[] {
  const out = [...games];
  switch (key) {
    case 'priority':
      return out;
    case 'mostWanted':
      return out.sort(
        (a, b) => b.wantedBy.length - a.wantedBy.length || byName(a, b)
      );
    case 'discount':
      return out.sort(
        (a, b) => b.discountPercent - a.discountPercent || byName(a, b)
      );
    case 'price':
      return out.sort((a, b) => {
        if (a.priceInCents === null && b.priceInCents === null) return byName(a, b);
        if (a.priceInCents === null) return 1;
        if (b.priceInCents === null) return -1;
        return a.priceInCents - b.priceInCents || byName(a, b);
      });
    case 'name':
      return out.sort(byName);
  }
}

export function groupByFriend(
  statuses: FriendStatus[],
  games: WishGame[],
  filters: GameFilters,
  key: SortKey
): { friendId: string; visible: boolean; games: WishGame[] }[] {
  const byId = new Map(games.map(g => [g.appId, g]));
  return statuses.map(s => {
    const theirs = s.appIds.flatMap(id => {
      const g = byId.get(id);
      return g ? [g] : [];
    });
    return {
      friendId: s.friendId,
      visible: s.visible,
      games: sortGames(filterGames(theirs, filters), key),
    };
  });
}
