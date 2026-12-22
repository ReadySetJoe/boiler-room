# Friend Wishlists Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A free `/wishlists` page where a user picks Steam friends and views their wishlists by friend or by game, filterable to games the user owns.

**Architecture:** One new GraphQL query (`getFriendWishlists`) fetches the selected friends' wishlists and batched store details server-side, behind the existing session auth. The page renders both views and the filters client-side from that single result using small pure helpers in `lib/wishlists.ts`.

**Tech Stack:** Next.js 16 (pages router), Apollo Server/Client, graphql-codegen, MUI 5, vitest, axios.

**Spec:** `docs/superpowers/specs/2026-12-22-friend-wishlists-design.md`

## Global Constraints

- Max **30** friends per query; more → `FORBIDDEN` (`forbidden()` from `lib/auth.ts`), no Steam calls made.
- Every requested id must be one of the user's Steam friends (`fetchFriendIds`), else `FORBIDDEN`. The user's own id and duplicates are silently dropped first (plan call, not in spec).
- Identity only via `requireUser(context as GraphQLContext)` from `lib/auth.ts`. Never accept a steamId argument.
- Wishlist fetch: `https://api.steampowered.com/IWishlistService/GetWishlist/v1/?key=${STEAM_API_KEY}&steamid=<id>`, concurrency **5**. Details: `https://api.steampowered.com/IStoreBrowseService/GetItems/v1/?key=...&input_json=<urlencoded JSON>`, **100** appids per request, `context: { country_code: 'US', language: 'english' }`, `data_request: { include_basic_info: true }`.
- Short cache on both calls: **2 minutes** (`2 * 60 * 1000`).
- Wishlist ordering per friend: items with `priority > 0` ascending, then `priority === 0` by `date_added` descending.
- Game `image` is `https://cdn.akamai.steamstatic.com/steam/apps/${appid}/header.jpg`; `url` is `https://store.steampowered.com/app/${appid}`.
- UI copy, exact: toggles `By friend` / `By game`, `All` / `Games I own`, switch `Hide coming soon` (default off), buttons `Select all`, `Clear`, `Find wishlists`. Notice: `No visible wishlist for {names} — they may need to make their wishlist public in their Steam privacy settings.`
- Lint rule `no-explicit-any` is an error in source files (tests may use `any`). `npm run lint`, `npx tsc --noEmit`, `npx vitest run` must pass before each commit.

## Review Focus

- Friend wishlist contains an appid the store details call omits (delisted/unavailable): game dropped, no crash, friend's `appIds` excludes it. (Task 3)
- More than 100 unique appids across friends: details are fetched in batches of 100. (Task 3)
- `friendIds` containing the user's own id or duplicates: dropped, not `FORBIDDEN`, no duplicate fetches. (Task 3)
- Empty `friendIds`, or every friend invisible: returns empty lists with zero detail calls; page shows only the notice. (Tasks 3, 4)
- Free games (no price) and unpriced/unreleased games: `price` null or `"Free"`, sorted last by price; user's library private/empty → `ownedKnown: false`, toggle disabled. (Tasks 2, 3, 4)

---

### Task 1: Cache TTL and JSON helper in `lib/http.ts`

**Files:**
- Modify: `lib/http.ts`
- Test: `__tests__/http.test.ts`

**Interfaces:**
- Consumes: existing `cachedGet(url)`, `clearHttpCache()`.
- Produces: `cachedGet(url: string, ttlMs?: number): Promise<{ data: string }>` (default TTL unchanged at 10 min) and `cachedGetJson<T>(url: string, ttlMs?: number): Promise<T>` (parses string bodies, returns object bodies as-is).

- [ ] **Step 1: Add failing tests** to `__tests__/http.test.ts`: `'expires entries after a custom ttl'` (use `vi.useFakeTimers`; `cachedGet(url, 1000)`, advance 1001 ms, second call hits axios again → `get` called twice); `'cachedGetJson parses a string body'` (mock returns `{ data: '{"a":1}' }`, expect `{ a: 1 }`); `'cachedGetJson passes through an object body'`.
- [ ] **Step 2: Run** `npx vitest run __tests__/http.test.ts` — expect the 3 new tests FAIL.
- [ ] **Step 3: Implement** the signatures above in `lib/http.ts`. Store `expires` using the per-call TTL; `cachedGetJson` wraps `cachedGet`.
- [ ] **Step 4: Run** `npx vitest run __tests__/http.test.ts` — expect all PASS.
- [ ] **Step 5: Commit** `git add lib/http.ts __tests__/http.test.ts && git commit -m "Add per-call cache TTL and JSON helper"` (end message with the attribution line from the session).

### Task 2: Pure view helpers `lib/wishlists.ts`

**Files:**
- Create: `lib/wishlists.ts`
- Test: `__tests__/wishlists-helpers.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export interface WishGame { appId: string; name: string; image: string | null; url: string;
    price: string | null; originalPrice: string | null; priceInCents: number | null;
    discountPercent: number; comingSoon: boolean; owned: boolean; wantedBy: string[] }
  export interface FriendStatus { friendId: string; visible: boolean; appIds: string[] }
  export type SortKey = 'priority' | 'mostWanted' | 'discount' | 'price' | 'name'
  export interface GameFilters { ownedOnly: boolean; hideComingSoon: boolean }
  export function filterGames(games: WishGame[], f: GameFilters): WishGame[]
  export function sortGames(games: WishGame[], key: SortKey): WishGame[]   // new array; never mutates
  export function groupByFriend(statuses: FriendStatus[], games: WishGame[], f: GameFilters, key: SortKey): { friendId: string; visible: boolean; games: WishGame[] }[]
  ```
  `sortGames`: `'priority'` returns input order; `mostWanted` = `wantedBy.length` desc then name; `discount` = `discountPercent` desc; `price` = `priceInCents` asc with `null` last; `name` = case-insensitive `localeCompare`. `groupByFriend` resolves `appIds` to games (skipping unknown ids), applies `filterGames`, then `sortGames`, keeping statuses in input order.

- [ ] **Step 1: Write failing tests**, one `it` each: `filterGames` owned-only keeps only `owned`; hide-coming-soon removes `comingSoon`; both flags combine; `sortGames('price')` puts `priceInCents: null` last and does not mutate its input; `sortGames('mostWanted')` orders `[3 wanted, 1 wanted]` and breaks ties by name; `sortGames('discount')`; `groupByFriend` keeps `appIds` order for `'priority'`, skips an appId absent from `games`, returns `{ visible: false, games: [] }` for an invisible friend, and applies filters per friend.
- [ ] **Step 2: Run** `npx vitest run __tests__/wishlists-helpers.test.ts` — expect FAIL (module missing).
- [ ] **Step 3: Implement** the functions above in `lib/wishlists.ts` (no React, no imports from generated code).
- [ ] **Step 4: Run** the same command — expect all PASS.
- [ ] **Step 5: Commit** `git add lib/wishlists.ts __tests__/wishlists-helpers.test.ts && git commit -m "Add wishlist filter/sort/group helpers"`.

### Task 3: `getFriendWishlists` query, resolver and tests

**Files:**
- Modify: `graphql/schema.graphql`, `graphql/resolvers/friend.ts` (export `fetchFriendIds`, already defined there), `graphql/resolvers/index.ts`, `docs/superpowers/specs/2026-12-22-friend-wishlists-design.md` (add `priceInCents: Int` to the `WishlistGame` block — needed for price sort)
- Create: `graphql/queries/get-friend-wishlists.graphql`, `graphql/resolvers/wishlist.ts`
- Regenerate: `generated/*` via `npx graphql-codegen --config codegen.ts`
- Test: `__tests__/wishlist-resolver.test.ts`

**Interfaces:**
- Consumes: `requireUser`, `forbidden`, `GraphQLContext` (`lib/auth.ts`); `fetchFriendIds(steamId: string): Promise<string[]>` (`friend.ts`); `cachedGetJson` (Task 1); `fetchOwnedGames(steamId)` (`lib/similar/library.ts`, returns `[]` when the library is private).
- Produces: schema exactly as in the spec plus `priceInCents: Int` on `WishlistGame`, and `getFriendWishlists(friendIds: [String!]!): FriendWishlists!` on `Query`. Query document `GetFriendWishlists($friendIds: [String!]!)` selecting every field. Resolver export `getFriendWishlists: QueryResolvers['getFriendWishlists']`.

- [ ] **Step 1: Write failing tests** in `__tests__/wishlist-resolver.test.ts`. Mock `axios` (default `get`) routing by URL substring (`GetFriendList`, `GetWishlist`, `GetItems`), `../lib/auth` (`requireUser` → `{ id: 'u1', steamId: '111' }`, `forbidden: m => new Error(m)`), and `../lib/similar/library`. Call `clearHttpCache()` in `beforeEach`. Tests (names exact):
  - `rejects when signed out and makes no Steam calls`
  - `rejects a friend id that is not a Steam friend and fetches no wishlists`
  - `rejects more than 30 friends before any Steam call`
  - `drops the user's own id and duplicate ids` (assert one `GetWishlist` call per distinct friend, none for `111`)
  - `returns empty lists and makes no calls for an empty friendIds`
  - `marks a friend with an empty or failing wishlist visible: false without failing the others`
  - `merges a game wanted by two friends once, with wantedBy listing both` and per-friend `appIds` ordered by priority (priority>0 asc, then date_added desc)
  - `drops an appid the details call omits from games and from appIds`
  - `fetches details in batches of 100` (150 unique appids → exactly 2 `GetItems` calls, `input_json` ids length 100 and 50)
  - `maps price, original price, discount, cents, coming soon, free` (free item → `price: 'Free'`, `priceInCents: 0`; no purchase option and not free → `price: null`, `priceInCents: null`)
  - `sets owned from the user's library and ownedKnown true`
  - `sets ownedKnown false and owned false everywhere when the library is empty or throws`
- [ ] **Step 2: Run** `npx vitest run __tests__/wishlist-resolver.test.ts` — expect FAIL (resolver missing).
- [ ] **Step 3: Add the schema** types/query and the `.graphql` document; run `npx graphql-codegen --config codegen.ts`; export `fetchFriendIds` from `friend.ts`.
- [ ] **Step 4: Implement `getFriendWishlists` in `graphql/resolvers/wishlist.ts`** following the spec's resolver steps 1–6 and the Global Constraints. Run friends with a small `mapWithConcurrency(items, 5, fn)` helper local to the file. Register it under `Query` in `graphql/resolvers/index.ts`.
- [ ] **Step 5: Run** `npx vitest run && npx tsc --noEmit && npm run lint` — expect all PASS/clean.
- [ ] **Step 6: Live check** against the dev server signed out: `curl` a `getFriendWishlists(friendIds:["1"])` query to `/api/graphql` — expect `UNAUTHENTICATED`.
- [ ] **Step 7: Commit** `git add -A -- . ':!next-env.d.ts' ':!tsconfig.tsbuildinfo' && git commit -m "Add getFriendWishlists query"`.

### Task 4: Wishlists page and navigation

**Files:**
- Create: `pages/wishlists.tsx`, `components/WishlistResults.tsx`
- Modify: `lib/features.ts` (insert after Buddies in the Discover group: `name: 'Wishlists'`, `navLabel: 'Wishlists'`, `url: '/wishlists'`, `description: 'See what your friends want, by friend or by game, to plan gifts'`)

**Interfaces:**
- Consumes: `GetMyFriendsDocument`, `GetFriendWishlistsDocument` (generated, Task 3); `filterGames`, `sortGames`, `groupByFriend`, types from `lib/wishlists.ts` (Task 2); `PageShell`, `SignInPrompt`, `GameCard` (`footer`, `highlight`, `subtitle` slots), `GameImage`.
- Produces: `components/WishlistResults.tsx` default export `WishlistResults({ data, friends }: { data: FriendWishlistsQuery['getFriendWishlists']; friends: { id: string; name: string; avatar: string }[] })` owning the view toggle, owned toggle, hide-coming-soon switch and sort menu state. `pages/wishlists.tsx` owns friend selection and the query (`useLazyQuery`).

- [ ] **Step 1: Implement `pages/wishlists.tsx`**: `SignInPrompt` (`title="Wishlists"`) when unauthenticated; friend chips as in `pages/buddies.tsx` (toggle `variant`, `aria-pressed`); `Select all`, `Clear`, `Find wishlists` (disabled with none selected); skeletons while loading; `Alert severity="error"` with the query error message; render `WishlistResults` on data.
- [ ] **Step 2: Implement `components/WishlistResults.tsx`** per the spec's Page section: `By friend` = one section per friend (name, count) of tile `GameCard`s; `By game` = row `GameCard`s with `highlight` = discount, `subtitle` = price, `footer` = `AvatarGroup` of `wantedBy` friends plus `Wanted by N`; sort options per view as in the spec; `Games I own` toggle disabled with a tooltip when `ownedKnown` is false; the exact invisible-friends notice from Global Constraints; an empty-state `Typography` when filters leave nothing. Wire all state through the Task 2 helpers (no filtering logic in JSX).
- [ ] **Step 3: Add the nav entry** in `lib/features.ts`.
- [ ] **Step 4: Run** `npx tsc --noEmit && npm run lint && npx vitest run` — expect clean/PASS.
- [ ] **Step 5: Live check**: with the dev server on port 3000, `curl -s -o /dev/null -w '%{http_code}' localhost:3000/wishlists` returns 200 and the signed-out HTML contains `Sign in with Steam`; `/` lists "Wishlists" after "Buddies".
- [ ] **Step 6: Commit** `git add -A -- . ':!next-env.d.ts' ':!tsconfig.tsbuildinfo' && git commit -m "Add wishlists page"`.

### Task 5: Verify against real data

**Files:** none (scratch scripts only, in the session scratchpad).

- [ ] **Step 1: Run the resolver against real friends** with a scratch script that mocks only `requireUser` (user `76561198061090157`) and calls `getFriendWishlists` for all 24 friends from `ISteamUser/GetFriendList`. Print aggregates only (counts of visible/invisible friends, unique games, games with prices, `ownedKnown`, elapsed ms), never friend names.
- [ ] **Step 2: Confirm** about 19 visible friends, 1 private, 4 empty (matches the 2026-12-22 probe), all games named, and the second identical run is served from cache (much faster, no extra Steam calls).
- [ ] **Step 3: Report to the user** the numbers and that signed-in UI could not be exercised without a Steam login; ask them to click through `/wishlists` once.
