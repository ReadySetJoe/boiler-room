/* eslint-disable */
import { TypedDocumentNode as DocumentNode } from '@graphql-typed-document-node/core';
export type Maybe<T> = T | null;
export type InputMaybe<T> = Maybe<T>;
export type Exact<T extends { [key: string]: unknown }> = { [K in keyof T]: T[K] };
export type MakeOptional<T, K extends keyof T> = Omit<T, K> & { [SubKey in K]?: Maybe<T[SubKey]> };
export type MakeMaybe<T, K extends keyof T> = Omit<T, K> & { [SubKey in K]: Maybe<T[SubKey]> };
export type MakeEmpty<T extends { [key: string]: unknown }, K extends keyof T> = { [_ in K]?: never };
export type Incremental<T> = T | { [P in keyof T]?: P extends ' $fragmentName' | '__typename' ? T[P] : never };
/** All built-in and custom scalars, mapped to their actual values */
export type Scalars = {
  ID: { input: string; output: string; }
  String: { input: string; output: string; }
  Boolean: { input: boolean; output: boolean; }
  Int: { input: number; output: number; }
  Float: { input: number; output: number; }
};

export enum BundleSortField {
  Discount = 'DISCOUNT',
  Name = 'NAME',
  Price = 'PRICE'
}

export type BundleSortOptions = {
  field: BundleSortField;
  order: SortOrder;
};

export type FriendWishlistStatus = {
  __typename?: 'FriendWishlistStatus';
  appIds: Array<Scalars['ID']['output']>;
  friendId: Scalars['ID']['output'];
  visible: Scalars['Boolean']['output'];
};

export type FriendWishlists = {
  __typename?: 'FriendWishlists';
  detailsIncomplete: Scalars['Boolean']['output'];
  friends: Array<FriendWishlistStatus>;
  games: Array<WishlistGame>;
  ownedKnown: Scalars['Boolean']['output'];
};

export type MultiStoreResult = {
  __typename?: 'MultiStoreResult';
  cheapestEverDate?: Maybe<Scalars['String']['output']>;
  cheapestEverPrice?: Maybe<Scalars['String']['output']>;
  cheapestPrice?: Maybe<Scalars['String']['output']>;
  gameId: Scalars['String']['output'];
  stores: Array<StorePrice>;
  thumb?: Maybe<Scalars['String']['output']>;
  title: Scalars['String']['output'];
};

export type Mutation = {
  __typename?: 'Mutation';
  syncSimilarGames: SimilarSyncProgress;
};


export type MutationSyncSimilarGamesArgs = {
  restart?: InputMaybe<Scalars['Boolean']['input']>;
};

export type Query = {
  __typename?: 'Query';
  getBundlesByGameName?: Maybe<Array<Maybe<SteamBundle>>>;
  getFriendWishlists: FriendWishlists;
  getGamePrices?: Maybe<MultiStoreResult>;
  getMyBundles?: Maybe<Array<Maybe<SteamBundle>>>;
  getMyFriends?: Maybe<Array<Maybe<SteamFriend>>>;
  getMyLibrary?: Maybe<Array<Maybe<SteamGame>>>;
  getRecommendations: Array<Recommendation>;
  getSharedGames?: Maybe<Array<Maybe<SharedGame>>>;
  getSimilarStatus: SimilarStatus;
  getUserBundles?: Maybe<Array<Maybe<SteamBundle>>>;
  searchMultiStore?: Maybe<Array<Maybe<MultiStoreResult>>>;
  searchSteam?: Maybe<Array<Maybe<SteamGame>>>;
  updateUserBundles?: Maybe<Array<Maybe<SteamBundle>>>;
  updateUserGameBundle?: Maybe<SteamBundle>;
};


export type QueryGetBundlesByGameNameArgs = {
  name: Scalars['String']['input'];
};


export type QueryGetFriendWishlistsArgs = {
  friendIds: Array<Scalars['String']['input']>;
};


export type QueryGetGamePricesArgs = {
  gameId: Scalars['String']['input'];
};


export type QueryGetMyBundlesArgs = {
  sort?: InputMaybe<SortOptions>;
};


export type QueryGetMyLibraryArgs = {
  sort?: InputMaybe<SortOptions>;
};


export type QueryGetSharedGamesArgs = {
  friendIds: Array<Scalars['String']['input']>;
};


export type QueryGetUserBundlesArgs = {
  sort?: InputMaybe<BundleSortOptions>;
};


export type QuerySearchMultiStoreArgs = {
  q: Scalars['String']['input'];
};


export type QuerySearchSteamArgs = {
  bundlesOnly?: InputMaybe<Scalars['Boolean']['input']>;
  q: Scalars['String']['input'];
};


export type QueryUpdateUserGameBundleArgs = {
  gameName: Scalars['String']['input'];
};

export type Recommendation = {
  __typename?: 'Recommendation';
  because: Array<SteamGameRef>;
  id: Scalars['ID']['output'];
  image?: Maybe<Scalars['String']['output']>;
  name: Scalars['String']['output'];
  url: Scalars['String']['output'];
};

export type SharedGame = {
  __typename?: 'SharedGame';
  friends?: Maybe<Array<Maybe<SteamFriend>>>;
  game?: Maybe<SteamGame>;
};

export type SimilarStatus = {
  __typename?: 'SimilarStatus';
  synced: Scalars['Boolean']['output'];
};

export type SimilarSyncProgress = {
  __typename?: 'SimilarSyncProgress';
  done: Scalars['Boolean']['output'];
  privateLibrary: Scalars['Boolean']['output'];
  retryable: Scalars['Boolean']['output'];
  scanned: Scalars['Int']['output'];
  total: Scalars['Int']['output'];
};

export enum SortField {
  Name = 'NAME',
  PlaytimeForever = 'PLAYTIME_FOREVER',
  Price = 'PRICE'
}

export type SortOptions = {
  field: SortField;
  order: SortOrder;
};

export enum SortOrder {
  Asc = 'ASC',
  Desc = 'DESC'
}

export type SteamBundle = {
  __typename?: 'SteamBundle';
  discount?: Maybe<Scalars['String']['output']>;
  games?: Maybe<Array<Maybe<SteamGame>>>;
  id?: Maybe<Scalars['ID']['output']>;
  image?: Maybe<Scalars['String']['output']>;
  name: Scalars['String']['output'];
  price?: Maybe<Scalars['String']['output']>;
  url?: Maybe<Scalars['String']['output']>;
};

export type SteamFriend = {
  __typename?: 'SteamFriend';
  avatar?: Maybe<Scalars['String']['output']>;
  id?: Maybe<Scalars['ID']['output']>;
  name?: Maybe<Scalars['String']['output']>;
};

export type SteamGame = {
  __typename?: 'SteamGame';
  id?: Maybe<Scalars['ID']['output']>;
  image?: Maybe<Scalars['String']['output']>;
  name: Scalars['String']['output'];
  playtimeForever?: Maybe<Scalars['Int']['output']>;
  price?: Maybe<Scalars['String']['output']>;
  url?: Maybe<Scalars['String']['output']>;
};

export type SteamGameRef = {
  __typename?: 'SteamGameRef';
  id: Scalars['ID']['output'];
  name: Scalars['String']['output'];
};

export type StorePrice = {
  __typename?: 'StorePrice';
  dealUrl: Scalars['String']['output'];
  price: Scalars['String']['output'];
  retailPrice: Scalars['String']['output'];
  savings?: Maybe<Scalars['String']['output']>;
  storeIcon?: Maybe<Scalars['String']['output']>;
  storeId: Scalars['String']['output'];
  storeName: Scalars['String']['output'];
};

export type WishlistGame = {
  __typename?: 'WishlistGame';
  appId: Scalars['ID']['output'];
  comingSoon: Scalars['Boolean']['output'];
  discountPercent: Scalars['Int']['output'];
  image?: Maybe<Scalars['String']['output']>;
  name: Scalars['String']['output'];
  originalPrice?: Maybe<Scalars['String']['output']>;
  owned: Scalars['Boolean']['output'];
  price?: Maybe<Scalars['String']['output']>;
  priceInCents?: Maybe<Scalars['Int']['output']>;
  url: Scalars['String']['output'];
  wantedBy: Array<Scalars['ID']['output']>;
};

export type GetBundlesByGameNameQueryVariables = Exact<{
  name: Scalars['String']['input'];
}>;


export type GetBundlesByGameNameQuery = { __typename?: 'Query', getBundlesByGameName?: Array<{ __typename?: 'SteamBundle', id?: string | null, name: string, image?: string | null, url?: string | null, price?: string | null, discount?: string | null, games?: Array<{ __typename?: 'SteamGame', id?: string | null, name: string, image?: string | null, url?: string | null } | null> | null } | null> | null };

export type GetFriendWishlistsQueryVariables = Exact<{
  friendIds: Array<Scalars['String']['input']> | Scalars['String']['input'];
}>;


export type GetFriendWishlistsQuery = { __typename?: 'Query', getFriendWishlists: { __typename?: 'FriendWishlists', ownedKnown: boolean, detailsIncomplete: boolean, friends: Array<{ __typename?: 'FriendWishlistStatus', friendId: string, visible: boolean, appIds: Array<string> }>, games: Array<{ __typename?: 'WishlistGame', appId: string, name: string, image?: string | null, url: string, price?: string | null, originalPrice?: string | null, priceInCents?: number | null, discountPercent: number, comingSoon: boolean, owned: boolean, wantedBy: Array<string> }> } };

export type GetGamePricesQueryVariables = Exact<{
  gameId: Scalars['String']['input'];
}>;


export type GetGamePricesQuery = { __typename?: 'Query', getGamePrices?: { __typename?: 'MultiStoreResult', gameId: string, title: string, thumb?: string | null, cheapestPrice?: string | null, cheapestEverPrice?: string | null, cheapestEverDate?: string | null, stores: Array<{ __typename?: 'StorePrice', storeId: string, storeName: string, price: string, retailPrice: string, savings?: string | null, dealUrl: string, storeIcon?: string | null }> } | null };

export type GetMyBundlesQueryVariables = Exact<{
  sort?: InputMaybe<SortOptions>;
}>;


export type GetMyBundlesQuery = { __typename?: 'Query', getMyBundles?: Array<{ __typename?: 'SteamBundle', id?: string | null, name: string, image?: string | null, url?: string | null, price?: string | null, games?: Array<{ __typename?: 'SteamGame', id?: string | null, name: string, image?: string | null, url?: string | null } | null> | null } | null> | null };

export type GetMyFriendsQueryVariables = Exact<{ [key: string]: never; }>;


export type GetMyFriendsQuery = { __typename?: 'Query', getMyFriends?: Array<{ __typename?: 'SteamFriend', id?: string | null, name?: string | null, avatar?: string | null } | null> | null };

export type GetMyLibraryQueryVariables = Exact<{
  sort?: InputMaybe<SortOptions>;
}>;


export type GetMyLibraryQuery = { __typename?: 'Query', getMyLibrary?: Array<{ __typename?: 'SteamGame', id?: string | null, name: string, image?: string | null, url?: string | null, playtimeForever?: number | null } | null> | null };

export type GetRecommendationsQueryVariables = Exact<{ [key: string]: never; }>;


export type GetRecommendationsQuery = { __typename?: 'Query', getRecommendations: Array<{ __typename?: 'Recommendation', id: string, name: string, image?: string | null, url: string, because: Array<{ __typename?: 'SteamGameRef', id: string, name: string }> }> };

export type GetSharedGamesQueryVariables = Exact<{
  friendIds: Array<Scalars['String']['input']> | Scalars['String']['input'];
}>;


export type GetSharedGamesQuery = { __typename?: 'Query', getSharedGames?: Array<{ __typename?: 'SharedGame', game?: { __typename?: 'SteamGame', id?: string | null, name: string, image?: string | null, url?: string | null } | null, friends?: Array<{ __typename?: 'SteamFriend', id?: string | null, name?: string | null, avatar?: string | null } | null> | null } | null> | null };

export type GetSimilarStatusQueryVariables = Exact<{ [key: string]: never; }>;


export type GetSimilarStatusQuery = { __typename?: 'Query', getSimilarStatus: { __typename?: 'SimilarStatus', synced: boolean } };

export type GetUserBundlesQueryVariables = Exact<{
  sort?: InputMaybe<BundleSortOptions>;
}>;


export type GetUserBundlesQuery = { __typename?: 'Query', getUserBundles?: Array<{ __typename?: 'SteamBundle', id?: string | null, name: string, image?: string | null, url?: string | null, price?: string | null, discount?: string | null } | null> | null };

export type SearchMultiStoreQueryVariables = Exact<{
  q: Scalars['String']['input'];
}>;


export type SearchMultiStoreQuery = { __typename?: 'Query', searchMultiStore?: Array<{ __typename?: 'MultiStoreResult', gameId: string, title: string, thumb?: string | null, cheapestPrice?: string | null } | null> | null };

export type SearchSteamQueryVariables = Exact<{
  q: Scalars['String']['input'];
  bundlesOnly?: InputMaybe<Scalars['Boolean']['input']>;
}>;


export type SearchSteamQuery = { __typename?: 'Query', searchSteam?: Array<{ __typename?: 'SteamGame', id?: string | null, name: string, image?: string | null, url?: string | null, price?: string | null } | null> | null };

export type SyncSimilarGamesMutationVariables = Exact<{
  restart?: InputMaybe<Scalars['Boolean']['input']>;
}>;


export type SyncSimilarGamesMutation = { __typename?: 'Mutation', syncSimilarGames: { __typename?: 'SimilarSyncProgress', scanned: number, total: number, done: boolean, privateLibrary: boolean, retryable: boolean } };

export type UpdateUserBundlesQueryVariables = Exact<{ [key: string]: never; }>;


export type UpdateUserBundlesQuery = { __typename?: 'Query', updateUserBundles?: Array<{ __typename?: 'SteamBundle', id?: string | null, name: string, image?: string | null, url?: string | null, price?: string | null } | null> | null };

export type UpdateUserGameBundleQueryVariables = Exact<{
  gameName: Scalars['String']['input'];
}>;


export type UpdateUserGameBundleQuery = { __typename?: 'Query', updateUserGameBundle?: { __typename?: 'SteamBundle', id?: string | null } | null };


export const GetBundlesByGameNameDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"GetBundlesByGameName"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"name"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"getBundlesByGameName"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"name"},"value":{"kind":"Variable","name":{"kind":"Name","value":"name"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"url"}},{"kind":"Field","name":{"kind":"Name","value":"price"}},{"kind":"Field","name":{"kind":"Name","value":"discount"}},{"kind":"Field","name":{"kind":"Name","value":"games"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"url"}}]}}]}}]}}]} as unknown as DocumentNode<GetBundlesByGameNameQuery, GetBundlesByGameNameQueryVariables>;
export const GetFriendWishlistsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"GetFriendWishlists"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"friendIds"}},"type":{"kind":"NonNullType","type":{"kind":"ListType","type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"getFriendWishlists"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"friendIds"},"value":{"kind":"Variable","name":{"kind":"Name","value":"friendIds"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"ownedKnown"}},{"kind":"Field","name":{"kind":"Name","value":"detailsIncomplete"}},{"kind":"Field","name":{"kind":"Name","value":"friends"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"friendId"}},{"kind":"Field","name":{"kind":"Name","value":"visible"}},{"kind":"Field","name":{"kind":"Name","value":"appIds"}}]}},{"kind":"Field","name":{"kind":"Name","value":"games"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"appId"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"url"}},{"kind":"Field","name":{"kind":"Name","value":"price"}},{"kind":"Field","name":{"kind":"Name","value":"originalPrice"}},{"kind":"Field","name":{"kind":"Name","value":"priceInCents"}},{"kind":"Field","name":{"kind":"Name","value":"discountPercent"}},{"kind":"Field","name":{"kind":"Name","value":"comingSoon"}},{"kind":"Field","name":{"kind":"Name","value":"owned"}},{"kind":"Field","name":{"kind":"Name","value":"wantedBy"}}]}}]}}]}}]} as unknown as DocumentNode<GetFriendWishlistsQuery, GetFriendWishlistsQueryVariables>;
export const GetGamePricesDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"GetGamePrices"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"gameId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"getGamePrices"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"gameId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"gameId"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"gameId"}},{"kind":"Field","name":{"kind":"Name","value":"title"}},{"kind":"Field","name":{"kind":"Name","value":"thumb"}},{"kind":"Field","name":{"kind":"Name","value":"cheapestPrice"}},{"kind":"Field","name":{"kind":"Name","value":"cheapestEverPrice"}},{"kind":"Field","name":{"kind":"Name","value":"cheapestEverDate"}},{"kind":"Field","name":{"kind":"Name","value":"stores"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"storeId"}},{"kind":"Field","name":{"kind":"Name","value":"storeName"}},{"kind":"Field","name":{"kind":"Name","value":"price"}},{"kind":"Field","name":{"kind":"Name","value":"retailPrice"}},{"kind":"Field","name":{"kind":"Name","value":"savings"}},{"kind":"Field","name":{"kind":"Name","value":"dealUrl"}},{"kind":"Field","name":{"kind":"Name","value":"storeIcon"}}]}}]}}]}}]} as unknown as DocumentNode<GetGamePricesQuery, GetGamePricesQueryVariables>;
export const GetMyBundlesDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"GetMyBundles"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"sort"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"SortOptions"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"getMyBundles"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"sort"},"value":{"kind":"Variable","name":{"kind":"Name","value":"sort"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"url"}},{"kind":"Field","name":{"kind":"Name","value":"price"}},{"kind":"Field","name":{"kind":"Name","value":"games"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"url"}}]}}]}}]}}]} as unknown as DocumentNode<GetMyBundlesQuery, GetMyBundlesQueryVariables>;
export const GetMyFriendsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"GetMyFriends"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"getMyFriends"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"avatar"}}]}}]}}]} as unknown as DocumentNode<GetMyFriendsQuery, GetMyFriendsQueryVariables>;
export const GetMyLibraryDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"GetMyLibrary"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"sort"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"SortOptions"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"getMyLibrary"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"sort"},"value":{"kind":"Variable","name":{"kind":"Name","value":"sort"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"url"}},{"kind":"Field","name":{"kind":"Name","value":"playtimeForever"}}]}}]}}]} as unknown as DocumentNode<GetMyLibraryQuery, GetMyLibraryQueryVariables>;
export const GetRecommendationsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"GetRecommendations"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"getRecommendations"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"url"}},{"kind":"Field","name":{"kind":"Name","value":"because"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}}]}}]} as unknown as DocumentNode<GetRecommendationsQuery, GetRecommendationsQueryVariables>;
export const GetSharedGamesDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"GetSharedGames"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"friendIds"}},"type":{"kind":"NonNullType","type":{"kind":"ListType","type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"getSharedGames"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"friendIds"},"value":{"kind":"Variable","name":{"kind":"Name","value":"friendIds"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"game"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"url"}}]}},{"kind":"Field","name":{"kind":"Name","value":"friends"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"avatar"}}]}}]}}]}}]} as unknown as DocumentNode<GetSharedGamesQuery, GetSharedGamesQueryVariables>;
export const GetSimilarStatusDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"GetSimilarStatus"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"getSimilarStatus"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"synced"}}]}}]}}]} as unknown as DocumentNode<GetSimilarStatusQuery, GetSimilarStatusQueryVariables>;
export const GetUserBundlesDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"GetUserBundles"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"sort"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"BundleSortOptions"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"getUserBundles"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"sort"},"value":{"kind":"Variable","name":{"kind":"Name","value":"sort"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"url"}},{"kind":"Field","name":{"kind":"Name","value":"price"}},{"kind":"Field","name":{"kind":"Name","value":"discount"}}]}}]}}]} as unknown as DocumentNode<GetUserBundlesQuery, GetUserBundlesQueryVariables>;
export const SearchMultiStoreDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"SearchMultiStore"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"q"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"searchMultiStore"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"q"},"value":{"kind":"Variable","name":{"kind":"Name","value":"q"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"gameId"}},{"kind":"Field","name":{"kind":"Name","value":"title"}},{"kind":"Field","name":{"kind":"Name","value":"thumb"}},{"kind":"Field","name":{"kind":"Name","value":"cheapestPrice"}}]}}]}}]} as unknown as DocumentNode<SearchMultiStoreQuery, SearchMultiStoreQueryVariables>;
export const SearchSteamDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"SearchSteam"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"q"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"bundlesOnly"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"searchSteam"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"q"},"value":{"kind":"Variable","name":{"kind":"Name","value":"q"}}},{"kind":"Argument","name":{"kind":"Name","value":"bundlesOnly"},"value":{"kind":"Variable","name":{"kind":"Name","value":"bundlesOnly"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"url"}},{"kind":"Field","name":{"kind":"Name","value":"price"}}]}}]}}]} as unknown as DocumentNode<SearchSteamQuery, SearchSteamQueryVariables>;
export const SyncSimilarGamesDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"SyncSimilarGames"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"restart"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"syncSimilarGames"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"restart"},"value":{"kind":"Variable","name":{"kind":"Name","value":"restart"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"scanned"}},{"kind":"Field","name":{"kind":"Name","value":"total"}},{"kind":"Field","name":{"kind":"Name","value":"done"}},{"kind":"Field","name":{"kind":"Name","value":"privateLibrary"}},{"kind":"Field","name":{"kind":"Name","value":"retryable"}}]}}]}}]} as unknown as DocumentNode<SyncSimilarGamesMutation, SyncSimilarGamesMutationVariables>;
export const UpdateUserBundlesDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"UpdateUserBundles"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"updateUserBundles"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"url"}},{"kind":"Field","name":{"kind":"Name","value":"price"}}]}}]}}]} as unknown as DocumentNode<UpdateUserBundlesQuery, UpdateUserBundlesQueryVariables>;
export const UpdateUserGameBundleDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"UpdateUserGameBundle"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"gameName"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"updateUserGameBundle"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"gameName"},"value":{"kind":"Variable","name":{"kind":"Name","value":"gameName"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}}]}}]}}]} as unknown as DocumentNode<UpdateUserGameBundleQuery, UpdateUserGameBundleQueryVariables>;