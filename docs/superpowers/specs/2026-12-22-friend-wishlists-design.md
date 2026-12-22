# Friend wishlists — design

Date: 2026-12-22 · Status: awaiting approval · Size: small feature (short design)

## Intent

Holiday gift shopping: see what your Steam friends have wishlisted so you can
buy for one friend, or spot a game several friends want and buy it for the
group. Free feature. (Premium layer — price-drop alerts, "I'm getting this"
claims — is a separate, later brainstorm and is out of scope.)

## Goals

- Pick friends, then see their wishlists two ways:
  - **By friend** — one section per friend (the "I have someone in mind" case).
  - **By game** — each game once, ranked by how many selected friends want it
    (the "buy it for the group" case).
- Filter **All / Games I own**. "I own" means the signed-in user owns the game
  (useful for co-op: a friend wants something you already play).
- Show sale price and discount, link to the Steam store page, label unreleased
  games ("coming soon") with an option to hide them.
- Friends whose wishlist can't be read are shown, not silently dropped.

## Non-goals / anti-goals

- No "games I don't own" filter (decided: harder to recommend, low value).
- No alerts, claims, gift tracking, stored snapshots, or background jobs.
- No per-friend regional pricing; prices are for one fixed store region.
- Must not become an open lookup of arbitrary Steam accounts (see Auth).

## Findings that shape the design (verified 2026-12-22 against 24 real friends)

- `IWishlistService/GetWishlist/v1` with the API key works: 19/24 friends
  returned items (median 24, max 231). 4 public profiles returned an empty
  response and 1 profile was private. Steam gives the same empty response for
  "private wishlist" and "no wishlist", so we cannot tell them apart.
- The response is only `appid`, `priority`, `date_added`. Names and prices come
  from `IStoreBrowseService/GetItems/v1`, which takes up to ~100 appids per
  request and returned names, formatted prices, discount %, `is_coming_soon`
  and `user_can_purchase_as_gift`.
- The old `store.steampowered.com/wishlist/.../wishlistdata` endpoint is dead.

## Approaches considered

1. **Load every friend at once, filter client-side.** Instant switching, but
   cost scales with friend count (hundreds of Steam calls for big lists).
2. **Pick friends first, then load (chosen).** Same flow as Buddies. Cost per
   search is bounded; both views and the owned filter are computed client-side
   from one result, so switching is instant after loading. An **All** button
   selects every friend (up to the cap).
3. **Store wishlists in the database with background refresh.** Best for
   alerts later, but needs a job runner and data model. Deferred to the
   premium work.

## Design

### API (GraphQL, one new query)

```graphql
getFriendWishlists(friendIds: [String!]!): FriendWishlists!

type FriendWishlists {
  friends: [FriendWishlistStatus!]!   # one per requested friend
  games: [WishlistGame!]!             # unique games across all of them
  ownedKnown: Boolean!                # false if the user's library is private
  detailsIncomplete: Boolean!         # some games could not be loaded from Steam
}
type FriendWishlistStatus {
  friendId: ID!
  visible: Boolean!                   # false = private/empty/unreadable
  appIds: [ID!]!                      # ordered by the friend's priority
}
type WishlistGame {
  appId: ID!
  name: String!
  image: String
  url: String!
  price: String                       # formatted, e.g. "$9.99"; null if none
  originalPrice: String
  priceInCents: Int                   # numeric, for price sorting; null if none
  discountPercent: Int!
  comingSoon: Boolean!
  owned: Boolean!
  wantedBy: [ID!]!                    # friend ids
}
```

Friends are referenced by id only; name/avatar come from the existing
`getMyFriends` data on the client (avoids the Apollo-cache clobbering bug that
`getSharedGames` had to work around).

### Resolver (`graphql/resolvers/wishlist.ts`)

1. `requireUser` (session-derived identity, per the auth work).
2. Dedupe `friendIds`; reject more than **30**; verify every id is one of the
   user's Steam friends (reuse `fetchFriendIds`, export it from `friend.ts`) —
   otherwise `FORBIDDEN`. Same rule as `getSharedGames`.
3. Fetch each friend's wishlist with limited concurrency (5 at a time). A
   non-200, a missing `items` field, or a thrown error marks that friend
   `visible: false`; it never fails the whole query.
4. Fetch details for the unique appids in batches of 100 via `GetItems`
   (country `US`, English — a fixed constant, noted in the UI footnote).
5. Fetch the user's owned appids (`fetchOwnedGames`); if that fails or is
   private, set `ownedKnown: false` and `owned: false` everywhere.
6. Short-TTL cache (about 2 minutes) on the wishlist and details calls by
   extending `lib/http.ts` with a per-call TTL, so toggling friends and
   re-searching does not re-hit Steam.

### Page (`pages/wishlists.tsx`, route `/wishlists`)

- Signed-out → `SignInPrompt`. Otherwise `PageShell`.
- Friend chips (avatar + name) from `getMyFriends`, a **Select all** button and
  **Clear**, and a **Find wishlists** button (same pattern as Buddies).
- Result controls: **By friend | By game** toggle, **All | Games I own**
  toggle (disabled with a tooltip when `ownedKnown` is false), a **Hide coming
  soon** switch, and a sort menu (By game: Most wanted, Biggest discount,
  Lowest price, Name. By friend: Their priority, Biggest discount, Lowest
  price, Name).
- **By friend:** a section per friend with a count, tiles via the shared
  `GameCard`. **By game:** `GameCard` rows with price, discount, "Wanted by N"
  and the wanting friends' avatars.
- Friends with `visible: false` are listed in a notice: "No visible wishlist
  for A, B — they may need to make their wishlist public in their Steam
  privacy settings."
- Loading skeletons; a failed query shows the error message in an `Alert`.
- Added to `lib/features.ts` after Buddies (so nav and home pick it up).

### Pure helpers (`lib/wishlists.ts`)

Grouping, sorting and filtering live in a small pure module so they can be
unit-tested without React: `groupByFriend`, `sortGames`, `filterGames`.

## Testing

- Resolver (mocked axios/auth/library): signed-out rejects with no Steam
  calls; non-friend id and >30 ids rejected without fetching; private/empty
  friends reported `visible: false` while others still return; games
  de-duplicated with correct `wantedBy`; details batched at 100; `owned` and
  `ownedKnown` set correctly; one failing friend does not fail the query.
- Helpers: sort orders, owned filter, coming-soon hiding, by-friend grouping.
- Manual check against the real account's friends on the dev server.

## Left to the builder

Exact copy, spacing and skeleton shapes; sort-menu implementation details;
whether `GameCard` needs a small extension for the "wanted by" avatars.

## Calls I made (change any of these)

- Region fixed to US/English for prices.
- Cap of 30 friends per search.
- Owned filter wording "Games I own" and disabled-when-unknown behavior.
- "Hide coming soon" defaults to off.
