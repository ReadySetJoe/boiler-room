# Similar-Games Recommendations — Design

## Intent
Help a signed-in Steam user discover games they don't own that are similar to games they do own. Steam's store page for each game has a "More like this" section; we use those relations as the recommendation signal. Each recommendation must show *why* it appears: which owned games point to it.

## User-visible behavior
New page (suggested route `/recommendations`, builder may pick the name; add it to existing nav the way other pages are).

1. **Never synced:** on load, the page automatically starts a sync of the user's library. Results fill in **live**: recommendations appear and re-rank as batches complete, with a progress indicator (e.g. "Scanned 42 / 310 games").
2. **Already synced:** the page shows recommendations immediately, plus a **Re-sync** button.
3. **Recommendation list:** games the user does NOT own, ranked by how many of the user's owned games list it as similar (descending; tie-break by name). Each item shows the game (image, name, link to store page) and the owned games that are the reason ("Because you own Hades, Dead Cells…"). Long reason lists may be truncated/expandable (builder's call).

## Goals
- Auth-gated like other pages (follow the pattern from commit `959158d`).
- Scraped relations are **shared across all users**: if game A was already scraped, another user owning A doesn't trigger a re-scrape.
- Live progress during first sync.

## Non-goals
- No scheduled/cron background scraping; sync is user-initiated (first visit or Re-sync).
- No personalization beyond library ownership (no playtime weighting) in v1.
- No friend-based recommendations.

## Anti-goals
- Must not hammer Steam: requests are paced; a block/ban from the store is a failure.
- Must not depend on a single long-running request surviving (deployment is likely serverless; `prisma migrate deploy` runs in `build`, Postgres via Prisma).

## Architecture decisions

**Stack (existing):** Next.js pages router, Apollo GraphQL (`pages/api/graphql.ts`, resolvers in `graphql/resolvers`), Prisma + Postgres, MUI, next-auth with `user.steamId`. Library is fetched live via Steam `GetOwnedGames` (`graphql/resolvers/library.ts`). Build on these; run `npm run codegen` after schema changes.

**Client-driven batched sync (my call).** Because a full library means hundreds of store-page requests, and serverless requests are short-lived, the scrape is *not* one long job. Instead a mutation (e.g. `syncSimilarGames`) processes a small batch of not-yet-scraped games (a handful, paced ~1 req/sec or similar) and returns progress `{ scanned, total, done }`. The client calls it in a loop until `done`, refetching recommendations between batches. This gives live updates and avoids needing a queue/worker. If this proves infeasible, fall back to a "working on it" message with the same batching underneath.

**Data (my sketch; builder finalizes):**
- `GameRelation` (or similar): `sourceSteamId`, `relatedSteamId`, plus related game's name/image, unique on the pair.
- `GameScrape` (or a column on a game table): per source game, `lastScrapedAt`, so a game with zero results still counts as scraped, and re-sync can skip fresh entries (staleness window is the builder's call, e.g. 30 days).
- Per-user `lastSyncedAt` (on `User` or a new table) to distinguish never-synced from synced.
- Existing `Game`/`UserGame` models are not populated by the library flow today; don't assume they hold the user's library. Use the live `GetOwnedGames` result as the library source.

**Scraping:** fetch `https://store.steampowered.com/app/<appid>` and parse the "More like this" section (jsdom is already a dependency). Handle the age-gate/cookie case, region redirects, delisted games, and missing section without failing the batch. Parsing selectors are the builder's job to verify against the live page.

**Re-sync:** re-scrapes only games that are new to the shared table or stale; always recomputes the user's recommendations from current library.

**Ranking query:** for the user's owned appids, group relations by `relatedSteamId`, exclude owned appids, order by count desc. Reasons = the source games for each related game.

## Left to the builder
Route/nav naming, exact batch size and delay, staleness window, table/column names, polling vs. mutation loop details, UI layout/styling within MUI, truncation of reasons, error/retry UX, tests.

## Additional calls made after builder review (my calls, not the user's)
- **Private/empty library:** if `GetOwnedGames` returns no games, show a message asking the user to set their Steam game details to public; do not mark the user as synced.
- **Concurrency:** one active sync per user (ignore duplicate batch calls from extra tabs). Add a minimal DB-backed claim on a game while it is being scraped so concurrent users don't scrape the same game or exceed pacing; keep it simple (claim timestamp that expires).
- **What to scan:** skip non-games (DLC, demos, tools, software) where the store page identifies them as such; recommendations show only games. Progress total counts only scannable games.
- **Abandoned/partial syncs:** closing the tab just stops; the next visit resumes remaining games. `lastSyncedAt` is set only when a sync completes. Partial results are shown while a sync is in progress.
- **Locale:** scrape with a fixed locale (`l=english`, `cc=us`) and age-check cookies so shared data is consistent.
- **Tables:** create new tables; do not modify existing `Game`/`UserGame`.

## Hosting (confirmed by user)
Deployed on Vercel (serverless). Plan tier not stated; assume the Hobby 10s request limit and size batches conservatively (about 4-5 games per batch, well under the limit). Batch size should be a single constant so it can be raised on a higher plan.

## Former open assumption (resolved above)
Hosting is assumed serverless (Vercel-style) with a per-request time limit; if it's actually a long-lived server, a simpler background job would also work.
