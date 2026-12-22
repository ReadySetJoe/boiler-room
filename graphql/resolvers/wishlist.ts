import type {
  FriendWishlists,
  QueryResolvers,
} from '../../generated/resolvers-types';
import { forbidden, requireUser, type GraphQLContext } from '../../lib/auth';
import { cachedGetJson } from '../../lib/http';
import { fetchOwnedGames } from '../../lib/similar/library';
import { fetchFriendIds } from './friend';

const MAX_FRIENDS = 30;
const WISHLIST_CONCURRENCY = 5;
const DETAILS_BATCH = 100;
const CACHE_TTL_MS = 2 * 60 * 1000;
const API = 'https://api.steampowered.com';

type WishlistItem = { appid: number; priority?: number; date_added?: number };
type StoreItem = {
  appid: number;
  name?: string;
  is_free?: boolean;
  is_coming_soon?: boolean;
  best_purchase_option?: {
    formatted_final_price?: string;
    formatted_original_price?: string;
    final_price_in_cents?: string | number;
    discount_pct?: number;
  };
};

async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  fn: (item: T) => Promise<R>
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const i = next++;
      results[i] = await fn(items[i]);
    }
  });
  await Promise.all(workers);
  return results;
}

const byPriorityThenNewest = (a: WishlistItem, b: WishlistItem) => {
  const pa = a.priority ?? 0;
  const pb = b.priority ?? 0;
  if (pa > 0 && pb > 0) return pa - pb;
  if (pa > 0) return -1;
  if (pb > 0) return 1;
  return (b.date_added ?? 0) - (a.date_added ?? 0);
};

async function fetchWishlist(friendId: string): Promise<string[] | null> {
  try {
    const res = await cachedGetJson<{ response?: { items?: WishlistItem[] } }>(
      `${API}/IWishlistService/GetWishlist/v1/?key=${process.env.STEAM_API_KEY}&steamid=${friendId}`,
      CACHE_TTL_MS
    );
    const items = res.response?.items;
    if (!Array.isArray(items) || items.length === 0) return null;
    return [...items].sort(byPriorityThenNewest).map(i => String(i.appid));
  } catch {
    return null;
  }
}

async function fetchDetails(appIds: string[]): Promise<Map<string, StoreItem>> {
  const found = new Map<string, StoreItem>();
  for (let i = 0; i < appIds.length; i += DETAILS_BATCH) {
    const input = {
      ids: appIds.slice(i, i + DETAILS_BATCH).map(id => ({ appid: Number(id) })),
      context: { country_code: 'US', language: 'english' },
      data_request: { include_basic_info: true },
    };
    try {
      const res = await cachedGetJson<{ response?: { store_items?: StoreItem[] } }>(
        `${API}/IStoreBrowseService/GetItems/v1/?key=${process.env.STEAM_API_KEY}&input_json=${encodeURIComponent(JSON.stringify(input))}`,
        CACHE_TTL_MS
      );
      for (const item of res.response?.store_items ?? []) {
        if (item.name) found.set(String(item.appid), item);
      }
    } catch {
      // A failed batch just leaves those games out; it must not fail the query.
    }
  }
  return found;
}

async function fetchOwnedIds(steamId: string): Promise<Set<string> | null> {
  try {
    const games = await fetchOwnedGames(steamId);
    return games.length > 0 ? new Set(games.map(g => g.id)) : null;
  } catch {
    return null;
  }
}

export const getFriendWishlists: QueryResolvers['getFriendWishlists'] = async (
  _parent,
  { friendIds },
  context
): Promise<FriendWishlists> => {
  const { steamId } = await requireUser(context as GraphQLContext);

  const requested = [...new Set(friendIds)].filter(id => id !== steamId);
  if (requested.length > MAX_FRIENDS) {
    throw forbidden(`Select at most ${MAX_FRIENDS} friends`);
  }
  if (requested.length === 0) {
    return { friends: [], games: [], ownedKnown: false };
  }

  const myFriends = new Set(await fetchFriendIds(steamId));
  if (!requested.every(id => myFriends.has(id))) {
    throw forbidden('You can only view wishlists of your Steam friends');
  }

  const lists = await mapWithConcurrency(requested, WISHLIST_CONCURRENCY, fetchWishlist);
  const uniqueAppIds = [...new Set(lists.flatMap(l => l ?? []))];
  if (uniqueAppIds.length === 0) {
    return {
      friends: requested.map(friendId => ({ friendId, visible: false, appIds: [] })),
      games: [],
      ownedKnown: false,
    };
  }

  const [details, ownedIds] = await Promise.all([
    fetchDetails(uniqueAppIds),
    fetchOwnedIds(steamId),
  ]);

  const wantedBy = new Map<string, string[]>();
  const friends = requested.map((friendId, i) => {
    const appIds = (lists[i] ?? []).filter(id => details.has(id));
    for (const id of appIds) wantedBy.set(id, [...(wantedBy.get(id) ?? []), friendId]);
    return { friendId, visible: lists[i] !== null, appIds };
  });

  const games = [...wantedBy.keys()].map(appId => {
    const item = details.get(appId)!;
    const option = item.best_purchase_option;
    const cents = option?.final_price_in_cents;
    const free = item.is_free === true;
    return {
      appId,
      name: item.name as string,
      image: `https://cdn.akamai.steamstatic.com/steam/apps/${appId}/header.jpg`,
      url: `https://store.steampowered.com/app/${appId}`,
      price: free ? 'Free' : (option?.formatted_final_price ?? null),
      originalPrice: free ? null : (option?.formatted_original_price ?? null),
      priceInCents: free ? 0 : cents === undefined ? null : Number(cents),
      discountPercent: free ? 0 : (option?.discount_pct ?? 0),
      comingSoon: item.is_coming_soon === true,
      owned: ownedIds?.has(appId) ?? false,
      wantedBy: wantedBy.get(appId)!,
    };
  });

  return { friends, games, ownedKnown: ownedIds !== null };
};
