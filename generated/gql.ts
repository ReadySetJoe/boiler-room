/* eslint-disable */
import * as types from './graphql';
import { TypedDocumentNode as DocumentNode } from '@graphql-typed-document-node/core';

/**
 * Map of all GraphQL operations in the project.
 *
 * This map has several performance disadvantages:
 * 1. It is not tree-shakeable, so it will include all operations in the project.
 * 2. It is not minifiable, so the string of a GraphQL query will be multiple times inside the bundle.
 * 3. It does not support dead code elimination, so it will add unused operations.
 *
 * Therefore it is highly recommended to use the babel or swc plugin for production.
 */
const documents = {
    "query GetBundlesByGameName($name: String!) {\n  getBundlesByGameName(name: $name) {\n    id\n    name\n    image\n    url\n    price\n    discount\n    games {\n      id\n      name\n      image\n      url\n    }\n  }\n}": types.GetBundlesByGameNameDocument,
    "query GetFriendWishlists($friendIds: [String!]!) {\n  getFriendWishlists(friendIds: $friendIds) {\n    ownedKnown\n    detailsIncomplete\n    friends {\n      friendId\n      visible\n      appIds\n    }\n    games {\n      appId\n      name\n      image\n      url\n      price\n      originalPrice\n      priceInCents\n      discountPercent\n      comingSoon\n      owned\n      wantedBy\n    }\n  }\n}": types.GetFriendWishlistsDocument,
    "query GetGamePrices($gameId: String!) {\n  getGamePrices(gameId: $gameId) {\n    gameId\n    title\n    thumb\n    cheapestPrice\n    cheapestEverPrice\n    cheapestEverDate\n    stores {\n      storeId\n      storeName\n      price\n      retailPrice\n      savings\n      dealUrl\n      storeIcon\n    }\n  }\n}": types.GetGamePricesDocument,
    "query GetMyBundles($sort: SortOptions) {\n  getMyBundles(sort: $sort) {\n    id\n    name\n    image\n    url\n    price\n    games {\n      id\n      name\n      image\n      url\n    }\n  }\n}": types.GetMyBundlesDocument,
    "query GetMyFriends {\n  getMyFriends {\n    id\n    name\n    avatar\n  }\n}": types.GetMyFriendsDocument,
    "query GetMyLibrary($sort: SortOptions) {\n  getMyLibrary(sort: $sort) {\n    id\n    name\n    image\n    url\n    playtimeForever\n  }\n}": types.GetMyLibraryDocument,
    "query GetRecommendations {\n  getRecommendations {\n    id\n    name\n    image\n    url\n    because {\n      id\n      name\n    }\n  }\n}": types.GetRecommendationsDocument,
    "query GetSharedGames($friendIds: [String!]!) {\n  getSharedGames(friendIds: $friendIds) {\n    game {\n      id\n      name\n      image\n      url\n    }\n    friends {\n      id\n      name\n      avatar\n    }\n  }\n}": types.GetSharedGamesDocument,
    "query GetSimilarStatus {\n  getSimilarStatus {\n    synced\n  }\n}": types.GetSimilarStatusDocument,
    "query GetUserBundles($sort: BundleSortOptions) {\n  getUserBundles(sort: $sort) {\n    id\n    name\n    image\n    url\n    price\n    discount\n  }\n}": types.GetUserBundlesDocument,
    "query SearchMultiStore($q: String!) {\n  searchMultiStore(q: $q) {\n    gameId\n    title\n    thumb\n    cheapestPrice\n  }\n}": types.SearchMultiStoreDocument,
    "query SearchSteam($q: String!, $bundlesOnly: Boolean) {\n  searchSteam(q: $q, bundlesOnly: $bundlesOnly) {\n    id\n    name\n    image\n    url\n    price\n  }\n}": types.SearchSteamDocument,
    "mutation SyncSimilarGames($restart: Boolean) {\n  syncSimilarGames(restart: $restart) {\n    scanned\n    total\n    done\n    privateLibrary\n    retryable\n  }\n}": types.SyncSimilarGamesDocument,
    "query UpdateUserBundles {\n  updateUserBundles {\n    id\n    name\n    image\n    url\n    price\n  }\n}": types.UpdateUserBundlesDocument,
    "query UpdateUserGameBundle($gameName: String!) {\n  updateUserGameBundle(gameName: $gameName) {\n    id\n  }\n}": types.UpdateUserGameBundleDocument,
};

/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 *
 *
 * @example
 * ```ts
 * const query = graphql(`query GetUser($id: ID!) { user(id: $id) { name } }`);
 * ```
 *
 * The query argument is unknown!
 * Please regenerate the types.
 */
export function graphql(source: string): unknown;

/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "query GetBundlesByGameName($name: String!) {\n  getBundlesByGameName(name: $name) {\n    id\n    name\n    image\n    url\n    price\n    discount\n    games {\n      id\n      name\n      image\n      url\n    }\n  }\n}"): (typeof documents)["query GetBundlesByGameName($name: String!) {\n  getBundlesByGameName(name: $name) {\n    id\n    name\n    image\n    url\n    price\n    discount\n    games {\n      id\n      name\n      image\n      url\n    }\n  }\n}"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "query GetFriendWishlists($friendIds: [String!]!) {\n  getFriendWishlists(friendIds: $friendIds) {\n    ownedKnown\n    detailsIncomplete\n    friends {\n      friendId\n      visible\n      appIds\n    }\n    games {\n      appId\n      name\n      image\n      url\n      price\n      originalPrice\n      priceInCents\n      discountPercent\n      comingSoon\n      owned\n      wantedBy\n    }\n  }\n}"): (typeof documents)["query GetFriendWishlists($friendIds: [String!]!) {\n  getFriendWishlists(friendIds: $friendIds) {\n    ownedKnown\n    detailsIncomplete\n    friends {\n      friendId\n      visible\n      appIds\n    }\n    games {\n      appId\n      name\n      image\n      url\n      price\n      originalPrice\n      priceInCents\n      discountPercent\n      comingSoon\n      owned\n      wantedBy\n    }\n  }\n}"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "query GetGamePrices($gameId: String!) {\n  getGamePrices(gameId: $gameId) {\n    gameId\n    title\n    thumb\n    cheapestPrice\n    cheapestEverPrice\n    cheapestEverDate\n    stores {\n      storeId\n      storeName\n      price\n      retailPrice\n      savings\n      dealUrl\n      storeIcon\n    }\n  }\n}"): (typeof documents)["query GetGamePrices($gameId: String!) {\n  getGamePrices(gameId: $gameId) {\n    gameId\n    title\n    thumb\n    cheapestPrice\n    cheapestEverPrice\n    cheapestEverDate\n    stores {\n      storeId\n      storeName\n      price\n      retailPrice\n      savings\n      dealUrl\n      storeIcon\n    }\n  }\n}"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "query GetMyBundles($sort: SortOptions) {\n  getMyBundles(sort: $sort) {\n    id\n    name\n    image\n    url\n    price\n    games {\n      id\n      name\n      image\n      url\n    }\n  }\n}"): (typeof documents)["query GetMyBundles($sort: SortOptions) {\n  getMyBundles(sort: $sort) {\n    id\n    name\n    image\n    url\n    price\n    games {\n      id\n      name\n      image\n      url\n    }\n  }\n}"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "query GetMyFriends {\n  getMyFriends {\n    id\n    name\n    avatar\n  }\n}"): (typeof documents)["query GetMyFriends {\n  getMyFriends {\n    id\n    name\n    avatar\n  }\n}"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "query GetMyLibrary($sort: SortOptions) {\n  getMyLibrary(sort: $sort) {\n    id\n    name\n    image\n    url\n    playtimeForever\n  }\n}"): (typeof documents)["query GetMyLibrary($sort: SortOptions) {\n  getMyLibrary(sort: $sort) {\n    id\n    name\n    image\n    url\n    playtimeForever\n  }\n}"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "query GetRecommendations {\n  getRecommendations {\n    id\n    name\n    image\n    url\n    because {\n      id\n      name\n    }\n  }\n}"): (typeof documents)["query GetRecommendations {\n  getRecommendations {\n    id\n    name\n    image\n    url\n    because {\n      id\n      name\n    }\n  }\n}"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "query GetSharedGames($friendIds: [String!]!) {\n  getSharedGames(friendIds: $friendIds) {\n    game {\n      id\n      name\n      image\n      url\n    }\n    friends {\n      id\n      name\n      avatar\n    }\n  }\n}"): (typeof documents)["query GetSharedGames($friendIds: [String!]!) {\n  getSharedGames(friendIds: $friendIds) {\n    game {\n      id\n      name\n      image\n      url\n    }\n    friends {\n      id\n      name\n      avatar\n    }\n  }\n}"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "query GetSimilarStatus {\n  getSimilarStatus {\n    synced\n  }\n}"): (typeof documents)["query GetSimilarStatus {\n  getSimilarStatus {\n    synced\n  }\n}"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "query GetUserBundles($sort: BundleSortOptions) {\n  getUserBundles(sort: $sort) {\n    id\n    name\n    image\n    url\n    price\n    discount\n  }\n}"): (typeof documents)["query GetUserBundles($sort: BundleSortOptions) {\n  getUserBundles(sort: $sort) {\n    id\n    name\n    image\n    url\n    price\n    discount\n  }\n}"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "query SearchMultiStore($q: String!) {\n  searchMultiStore(q: $q) {\n    gameId\n    title\n    thumb\n    cheapestPrice\n  }\n}"): (typeof documents)["query SearchMultiStore($q: String!) {\n  searchMultiStore(q: $q) {\n    gameId\n    title\n    thumb\n    cheapestPrice\n  }\n}"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "query SearchSteam($q: String!, $bundlesOnly: Boolean) {\n  searchSteam(q: $q, bundlesOnly: $bundlesOnly) {\n    id\n    name\n    image\n    url\n    price\n  }\n}"): (typeof documents)["query SearchSteam($q: String!, $bundlesOnly: Boolean) {\n  searchSteam(q: $q, bundlesOnly: $bundlesOnly) {\n    id\n    name\n    image\n    url\n    price\n  }\n}"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "mutation SyncSimilarGames($restart: Boolean) {\n  syncSimilarGames(restart: $restart) {\n    scanned\n    total\n    done\n    privateLibrary\n    retryable\n  }\n}"): (typeof documents)["mutation SyncSimilarGames($restart: Boolean) {\n  syncSimilarGames(restart: $restart) {\n    scanned\n    total\n    done\n    privateLibrary\n    retryable\n  }\n}"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "query UpdateUserBundles {\n  updateUserBundles {\n    id\n    name\n    image\n    url\n    price\n  }\n}"): (typeof documents)["query UpdateUserBundles {\n  updateUserBundles {\n    id\n    name\n    image\n    url\n    price\n  }\n}"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "query UpdateUserGameBundle($gameName: String!) {\n  updateUserGameBundle(gameName: $gameName) {\n    id\n  }\n}"): (typeof documents)["query UpdateUserGameBundle($gameName: String!) {\n  updateUserGameBundle(gameName: $gameName) {\n    id\n  }\n}"];

export function graphql(source: string) {
  return (documents as any)[source] ?? {};
}

export type DocumentType<TDocumentNode extends DocumentNode<any, any>> = TDocumentNode extends DocumentNode<  infer TType,  any>  ? TType  : never;