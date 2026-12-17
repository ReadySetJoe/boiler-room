# Similar-Games Recommendations Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A `/recommendations` page that scrapes Steam "More like this" for each game in the user's library (client-driven batches, live progress) and ranks unowned games by how many owned games point to them, with the owned games as reasons.

**Architecture:** Shared Postgres tables hold per-game scrape state and game→related-game relations. A GraphQL mutation scrapes one small batch per call (Vercel-safe); the page loops it until done and refetches recommendations between batches. Recommendations are computed from the live `GetOwnedGames` library plus the relation table.

**Tech Stack:** Next.js 14 pages router, Apollo Server/Client, Prisma + Postgres, MUI, next-auth (database sessions), axios, jsdom, graphql-codegen, vitest (new, dev-only).

**Spec:** `docs/superpowers/specs/2026-12-17-similar-games-recommendations-design.md`

## Global Constraints

- Vercel serverless, assume Hobby 10s limit: `BATCH_SIZE = 4`, `REQUEST_DELAY_MS = 1000`, both single exported constants in `lib/similar/constants.ts`.
- Staleness window `STALE_AFTER_DAYS = 30` in the same file.
- Scrape locale fixed: `l=english`, `cc=us`, age-check cookies (`birthtime`, `mature_content`, `wants_mature_content`).
- Shared relation data across users; do not modify existing `Game`/`UserGame` models.
- One active sync per user; per-game DB claim expires after 2 minutes.
- `lastSyncedAt` (`User.similarSyncedAt`) set only when every scannable game is scraped.
- Recommendations: unowned games only, count desc, tie-break name asc.
- Run `npm run codegen` after any `schema.graphql` / query change; commit generated files.
- Identify the user server-side from the next-auth session, never from a client-supplied steamId.

## Review Focus

- Private/empty library: page shows "make your game details public"; user not marked synced. (Task 4, 6)
- Game page with no "More like this" section: still marked scraped, zero relations, no retry loop. (Task 2, 3)
- Steam returns 429/403/5xx: batch stops early, failed game NOT marked scraped, error surfaced as retryable. (Task 3, 4)
- DLC/demo/tool in library: skipped, excluded from progress total. (Task 2, 4)
- Two tabs / double-fired batch calls: no duplicate scraping, no crash. (Task 4)
- Owned games never appear as recommendations; related game pointing from a *non*-owned source never counts. (Task 5)

---

## File Structure

- `prisma/schema.prisma` (modify) + migration: `GameScrape`, `GameRelation`, `User.similarSyncedAt`
- `lib/similar/constants.ts` (create): tuning constants
- `lib/similar/parse.ts` (create): pure HTML parsing
- `lib/similar/scrape.ts` (create): fetch + parse one game
- `lib/similar/library.ts` (create): `fetchOwnedGames` (extracted from `graphql/resolvers/library.ts`, which then imports it)
- `lib/similar/sync.ts` (create): batch sync service
- `lib/similar/rank.ts` (create): ranking + recommendations query
- `graphql/resolvers/similar.ts` (create), `graphql/resolvers/index.ts` + `graphql/schema.graphql` (modify), `graphql/queries/similar-*.graphql` (create)
- `pages/recommendations.tsx` (create), `pages/index.tsx` (modify: add card)
- `vitest.config.ts`, `__tests__/similar/*` (create)

### Task 1: Test tooling and database models

**Files:**
- Modify: `package.json` (add `vitest` devDependency, script `"test": "vitest run"`), `prisma/schema.prisma`
- Create: `vitest.config.ts`, `lib/similar/constants.ts`, migration via `npm run prisma:migrate -- --name similar_games`

**Interfaces:**
- Produces (Prisma models, used by Tasks 4-6):
  - `GameScrape { steamId String @id; name String; image String; isGame Boolean; scrapedAt DateTime?; claimedAt DateTime? }`
  - `GameRelation { sourceSteamId String; relatedSteamId String; relatedName String; relatedImage String; @@id([sourceSteamId, relatedSteamId]); @@index([relatedSteamId]) }`
  - `User.similarSyncedAt DateTime?`
- Produces: `BATCH_SIZE`, `REQUEST_DELAY_MS`, `STALE_AFTER_DAYS`, `CLAIM_TTL_MS` from `lib/similar/constants.ts`.

- [ ] **Step 1:** Add models/field above, `npm i -D vitest`, create `vitest.config.ts` (node environment, `__tests__/**/*.test.ts`).
- [ ] **Step 2:** Create the migration against the dev DB; confirm `npx prisma generate` succeeds.
- [ ] **Step 3:** Create `constants.ts` with the values from Global Constraints (`CLAIM_TTL_MS = 120000`).
- [ ] **Step 4:** Run `npx vitest run` → "No test files found" is acceptable; run `npx tsc --noEmit` → passes.
- [ ] **Step 5:** Commit `chore: add vitest and similar-games schema`.

### Task 2: Store-page parser

**Files:**
- Create: `lib/similar/parse.ts`, `__tests__/similar/parse.test.ts`, `__tests__/similar/fixtures/app-with-similar.html`, `fixtures/app-no-similar.html`, `fixtures/app-dlc.html`

**Interfaces:**
- Produces: `parseStorePage(html: string): { isGame: boolean; related: { steamId: string; name: string; image: string }[] }`

- [ ] **Step 1:** Save three real store pages as fixtures (a normal game, a game without the section, a DLC) using `l=english&cc=us` and the age cookies. Inspect the live DOM to find the "More like this" container, per-item appid/name/image, and how DLC/demo/software is signalled.
- [ ] **Step 2:** Write failing tests: normal page returns `isGame: true` and ≥1 related with numeric `steamId`, non-empty `name`, `image` URL; no-section page returns `{ isGame: true, related: [] }`; DLC page returns `isGame: false`; garbage string `"<html></html>"` returns `{ isGame: false, related: [] }` without throwing (add the review-focus case).
- [ ] **Step 3:** Run `npx vitest run __tests__/similar/parse.test.ts` → FAIL (module missing).
- [ ] **Step 4:** Implement `parseStorePage` with jsdom (already a dependency); dedupe related by `steamId`.
- [ ] **Step 5:** Run tests → PASS. Commit `feat: parse steam store similar games`.

### Task 3: Scraper

**Files:**
- Create: `lib/similar/scrape.ts`, `__tests__/similar/scrape.test.ts`

**Interfaces:**
- Consumes: `parseStorePage` (Task 2), `REQUEST_DELAY_MS` unused here.
- Produces: `scrapeGame(steamId: string): Promise<ScrapeResult>` where `type ScrapeResult = { status: 'ok'; isGame: boolean; related: Related[] } | { status: 'retry' }` and `Related = { steamId: string; name: string; image: string }`. Export `Related`/`ScrapeResult` types.

- [ ] **Step 1:** Tests (mock `axios.get` with `vi.mock('axios')`): 200 with fixture HTML → `status: 'ok'` with parsed related; request URL contains `appid` path, `l=english`, `cc=us`, and Cookie header includes the three age cookies; HTTP 429, 403 and 503 → `{ status: 'retry' }`; network error → `{ status: 'retry' }`; 404/redirect-to-home (delisted) → `{ status: 'ok', isGame: false, related: [] }`.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement with `validateStatus: () => true` and a 5s timeout. **Step 4:** Run → PASS. **Step 5:** Commit `feat: scrape one steam store page`.

### Task 4: Library extraction and batch sync service

**Files:**
- Create: `lib/similar/library.ts`, `lib/similar/sync.ts`, `__tests__/similar/sync.test.ts`
- Modify: `graphql/resolvers/library.ts` (call `fetchOwnedGames`, keep behavior identical)

**Interfaces:**
- Consumes: `scrapeGame`, constants, Prisma models.
- Produces:
  - `fetchOwnedGames(steamId: string): Promise<{ id: string; name: string; image: string; playtime: number }[]>` (empty array if profile private / no `games`)
  - `type SyncProgress = { scanned: number; total: number; done: boolean; privateLibrary: boolean; retryable: boolean }`
  - `syncBatch(user: { id: string; steamId: string }, opts?: { restart?: boolean }): Promise<SyncProgress>`

- [ ] **Step 1:** Extract `fetchOwnedGames`; make `getMyLibrary` use it; run `npx tsc --noEmit` → passes.
- [ ] **Step 2:** Tests (mock `lib/prisma`, `fetchOwnedGames`, `scrapeGame`, and the delay via fake timers): 
  - empty library → `{ privateLibrary: true, done: false }`, `similarSyncedAt` never set;
  - 10 unscraped games → one call scrapes exactly `BATCH_SIZE`, upserts relations, sets `scrapedAt`, returns `scanned = 4, total = 10, done = false`;
  - game with zero relations is still stamped `scrapedAt` (not rescanned next call);
  - `isGame: false` games are recorded with `isGame = false`, excluded from `total`;
  - `scrapeGame` returns `retry` → that game not stamped, batch stops, `retryable: true`;
  - games scraped within `STALE_AFTER_DAYS` are skipped; older ones are selected;
  - game with a live claim (`claimedAt` < `CLAIM_TTL_MS` ago) is skipped; claim taken via conditional `updateMany` and cleared after scrape;
  - when no remaining games: sets `User.similarSyncedAt`, returns `done: true`;
  - `restart: true` clears `similarSyncedAt` before selecting.
- [ ] **Step 3:** Run → FAIL. **Step 4:** Implement `syncBatch`: fetch library, upsert `GameScrape` rows for unseen appids (name/image from library), select pending (never scraped or stale, `isGame` not false, unclaimed), claim up to `BATCH_SIZE`, scrape sequentially waiting `REQUEST_DELAY_MS` between requests, persist, release claims in `finally`. Counts: `total` = library games with `isGame !== false`, `scanned` = those fresh. **Step 5:** Run → PASS. Commit `feat: batched similar-games sync service`.

### Task 5: Ranking

**Files:**
- Create: `lib/similar/rank.ts`, `__tests__/similar/rank.test.ts`

**Interfaces:**
- Produces:
  - `type Recommendation = { steamId: string; name: string; image: string; url: string; because: { steamId: string; name: string }[] }`
  - `rankRecommendations(relations: { sourceSteamId: string; relatedSteamId: string; relatedName: string; relatedImage: string }[], owned: { id: string; name: string }[]): Recommendation[]` (pure)
  - `getRecommendations(owned: { id: string; name: string }[]): Promise<Recommendation[]>` (queries `GameRelation` where `sourceSteamId in owned ids`, then ranks)

- [ ] **Step 1:** Tests for `rankRecommendations`: orders by count desc then name asc; excludes owned appids as recommendations; `because` lists only owned sources, deduped; sources not in `owned` ignored; `url` is `https://store.steampowered.com/app/<id>`; empty input → `[]`.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement both. **Step 4:** Run → PASS. **Step 5:** Commit `feat: rank similar-game recommendations`.

### Task 6: GraphQL API

**Files:**
- Modify: `graphql/schema.graphql`, `graphql/resolvers/index.ts`
- Create: `graphql/resolvers/similar.ts`, `graphql/queries/get-recommendations.graphql`, `graphql/queries/sync-similar-games.graphql`, `__tests__/similar/resolver.test.ts`

**Interfaces:**
- Consumes: `syncBatch`, `getRecommendations`, `fetchOwnedGames`, `authOptions` from `pages/api/auth/[...nextauth].ts`.
- Produces schema:
  - `type SimilarSyncProgress { scanned: Int! total: Int! done: Boolean! privateLibrary: Boolean! retryable: Boolean! }`
  - `type Recommendation { id: ID! name: String! image: String url: String! because: [SteamGameRef!]! }`, `type SteamGameRef { id: ID! name: String! }`
  - `type SimilarStatus { synced: Boolean! }`
  - `Query.getRecommendations: [Recommendation!]!`, `Query.getSimilarStatus: SimilarStatus!`, `Mutation.syncSimilarGames(restart: Boolean): SimilarSyncProgress!`
- Resolvers resolve the user via `getServerSession(req, res, authOptions(req))` then Prisma user lookup; unauthenticated → throw `GraphQLError('UNAUTHENTICATED')`.

- [ ] **Step 1:** Resolver tests (mock session/prisma/services): unauthenticated rejects for all three; `syncSimilarGames` passes `restart` through and returns progress; `getSimilarStatus.synced` reflects `similarSyncedAt`; `getRecommendations` uses the session user's steamId, never an argument.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Add schema, resolvers (add a `Mutation` key to the `Resolvers` object), query documents; run `npm run codegen`. **Step 4:** Run tests and `npx tsc --noEmit` → PASS. **Step 5:** Commit `feat: similar-games graphql api` (include generated files).

### Task 7: Recommendations page

**Files:**
- Create: `pages/recommendations.tsx`
- Modify: `pages/index.tsx` (add a card linking to `/recommendations`, matching existing card shape)

**Interfaces:**
- Consumes: generated `GetRecommendationsDocument`, `GetSimilarStatusDocument`, `SyncSimilarGamesDocument`.

Behavior (verify manually; no component test infrastructure exists in repo):
- Unauthenticated: same sign-in block as `pages/buddies.tsx`.
- On mount: query status. If not synced, auto-start the sync loop; the Re-sync button calls the loop with `restart: true` and is disabled while running.
- Loop: call mutation, update progress ("Scanned X / Y games" with MUI `LinearProgress`), `refetch` recommendations, repeat until `done`; stop and show a retry button on `retryable`; show the "make your game details public" message on `privateLibrary`. Guard against starting a second loop (ref flag) and stop on unmount.
- Cards use the `GameCard` look from `pages/buddies.tsx`; reasons rendered as "Because you own A, B, C…" truncated after 3 with "+N more" (tooltip lists all).

- [ ] **Step 1:** Implement page and index card. **Step 2:** `npx tsc --noEmit` and `npm run lint` pass. **Step 3:** Run `npm run dev`, sign in, and verify: first visit auto-syncs with progress and live-filling cards; reload shows results immediately plus Re-sync; private-profile account shows the message; two tabs do not error. **Step 4:** Commit `feat: recommendations page`.

### Final: `npx vitest run`, `npx tsc --noEmit`, and `npm run build` all pass.
