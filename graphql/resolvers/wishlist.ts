import axios from 'axios';
import { GraphQLError } from 'graphql';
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
// One request must not fan out without bound: wishlists can be thousands long.
const MAX_ITEMS_PER_FRIEND = 500;
const MAX_UNIQUE_GAMES = 3000;
const DETAILS_CONCURRENCY = 3;
const DETAILS_TIMEOUT_MS = 10_000;
const DETAIL_CACHE_MAX = 5000;
const ASSET_BASE = 'https://shared.fastly.steamstatic.com/store_item_assets/';
const API = 'https://api.steampowered.com';

type WishlistItem = { appid: number; priority?: number; date_added?: number };
type StoreItem = {
  appid: number;
  name?: string;
  is_free?: boolean;
  is_coming_soon?: boolean;
  assets?: { asset_url_format?: string; header?: string };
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
  const workers = Array.from(
    { length: Math.min(limit, items.length) },
    async () => {
      while (next < items.length) {
        const i = next++;
        results[i] = await fn(items[i]);
      }
    }
  );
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
    return [...items]
      .sort(byPriorityThenNewest)
      .slice(0, MAX_ITEMS_PER_FRIEND)
      .map(i => String(i.appid));
  } catch {
    return null;
  }
}

// Per-game cache so toggling friends only fetches games we haven't seen.
const detailCache = new Map<string, { expires: number; item: StoreItem }>();

export function clearWishlistCache() {
  detailCache.clear();
}

const trim = (item: StoreItem): StoreItem => ({
  appid: item.appid,
  name: item.name,
  is_free: item.is_free,
  is_coming_soon: item.is_coming_soon,
  assets: item.assets && {
    asset_url_format: item.assets.asset_url_format,
    header: item.assets.header,
  },
  best_purchase_option: item.best_purchase_option && {
    formatted_final_price: item.best_purchase_option.formatted_final_price,
    formatted_original_price:
      item.best_purchase_option.formatted_original_price,
    final_price_in_cents: item.best_purchase_option.final_price_in_cents,
    discount_pct: item.best_purchase_option.discount_pct,
  },
});

async function fetchDetailsBatch(ids: string[]): Promise<boolean> {
  const input = {
    ids: ids.map(id => ({ appid: Number(id) })),
    context: { country_code: 'US', language: 'english' },
    data_request: { include_basic_info: true, include_assets: true },
  };
  try {
    const res = await axios.get(
      `${API}/IStoreBrowseService/GetItems/v1/?key=${process.env.STEAM_API_KEY}&input_json=${encodeURIComponent(JSON.stringify(input))}`,
      { timeout: DETAILS_TIMEOUT_MS }
    );
    const body = typeof res.data === 'string' ? JSON.parse(res.data) : res.data;
    const expires = Date.now() + CACHE_TTL_MS;
    for (const item of (body?.response?.store_items ?? []) as StoreItem[]) {
      if (!item.name) continue;
      if (detailCache.size >= DETAIL_CACHE_MAX) {
        const oldest = detailCache.keys().next().value;
        if (oldest !== undefined) detailCache.delete(oldest);
      }
      detailCache.set(String(item.appid), { expires, item: trim(item) });
    }
    return true;
  } catch {
    return false;
  }
}

async function fetchDetails(
  appIds: string[]
): Promise<{ found: Map<string, StoreItem>; failedBatches: number }> {
  const now = Date.now();
  const missing = appIds.filter(
    id => (detailCache.get(id)?.expires ?? 0) <= now
  );
  const batches: string[][] = [];
  for (let i = 0; i < missing.length; i += DETAILS_BATCH) {
    batches.push(missing.slice(i, i + DETAILS_BATCH));
  }
  const ok = await mapWithConcurrency(
    batches,
    DETAILS_CONCURRENCY,
    fetchDetailsBatch
  );

  const found = new Map<string, StoreItem>();
  for (const id of appIds) {
    const hit = detailCache.get(id);
    if (hit) found.set(id, hit.item);
  }
  return { found, failedBatches: ok.filter(x => !x).length };
}

async function fetchOwnedIds(steamId: string): Promise<Set<string> | null> {
  try {
    const games = await fetchOwnedGames(steamId);
    return games.length > 0 ? new Set(games.map(g => g.id)) : null;
  } catch {
    return null;
  }
}

// Steam's art paths are not always /steam/apps/<id>/header.jpg (hashed
// filenames are common, especially for newer and unreleased games).
function headerImage(appId: string, item: StoreItem): string {
  const { asset_url_format: format, header } = item.assets ?? {};
  if (format && header) {
    return ASSET_BASE + format.replace('${FILENAME}', header);
  }
  return `https://cdn.akamai.steamstatic.com/steam/apps/${appId}/header.jpg`;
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
    return {
      friends: [],
      games: [],
      ownedKnown: false,
      detailsIncomplete: false,
    };
  }

  const myFriends = new Set(await fetchFriendIds(steamId));
  if (!requested.every(id => myFriends.has(id))) {
    throw forbidden('You can only view wishlists of your Steam friends');
  }

  const lists = await mapWithConcurrency(
    requested,
    WISHLIST_CONCURRENCY,
    fetchWishlist
  );
  const uniqueAppIds = [...new Set(lists.flatMap(l => l ?? []))].slice(
    0,
    MAX_UNIQUE_GAMES
  );
  if (uniqueAppIds.length === 0) {
    return {
      friends: requested.map(friendId => ({
        friendId,
        visible: false,
        appIds: [],
      })),
      games: [],
      ownedKnown: false,
      detailsIncomplete: false,
    };
  }

  const [{ found: details, failedBatches }, ownedIds] = await Promise.all([
    fetchDetails(uniqueAppIds),
    fetchOwnedIds(steamId),
  ]);

  if (failedBatches > 0 && details.size === 0) {
    throw new GraphQLError(
      'Steam store is unavailable right now. Please try again shortly.',
      { extensions: { code: 'STEAM_UNAVAILABLE' } }
    );
  }

  const wantedBy = new Map<string, string[]>();
  const friends = requested.map((friendId, i) => {
    const appIds = (lists[i] ?? []).filter(id => details.has(id));
    for (const id of appIds)
      wantedBy.set(id, [...(wantedBy.get(id) ?? []), friendId]);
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
      image: headerImage(appId, item),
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

  return {
    friends,
    games,
    ownedKnown: ownedIds !== null,
    detailsIncomplete: failedBatches > 0,
  };
};
