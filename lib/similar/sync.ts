import prisma from '../prisma';
import { fetchOwnedGames } from './library';
import { scrapeGame } from './scrape';
import {
  BATCH_SIZE,
  BATCH_TIME_BUDGET_MS,
  CLAIM_TTL_MS,
  MAX_SCRAPE_FAILURES,
  REQUEST_DELAY_MS,
  SCRAPE_TIMEOUT_MS,
  STALE_AFTER_DAYS,
} from './constants';

export type SyncProgress = {
  scanned: number;
  total: number;
  done: boolean;
  privateLibrary: boolean;
  retryable: boolean;
};

type Row = {
  steamId: string;
  isGame: boolean;
  scrapedAt: Date | null;
  claimedAt: Date | null;
  failures?: number;
};

const sleep = (ms: number) => new Promise<void>(r => setTimeout(r, ms));

export async function syncBatch(
  user: { id: string; steamId: string },
  opts: { restart?: boolean } = {}
): Promise<SyncProgress> {
  const start = Date.now();

  if (opts.restart) {
    await prisma.user.update({
      where: { id: user.id },
      data: { similarSyncedAt: null },
    });
  }

  const games = await fetchOwnedGames(user.steamId);
  if (games.length === 0) {
    return {
      scanned: 0,
      total: 0,
      done: false,
      privateLibrary: true,
      retryable: false,
    };
  }

  const ids = games.map(g => g.id);
  const rows: Row[] = await prisma.gameScrape.findMany({
    where: { steamId: { in: ids } },
  });
  const byId = new Map(rows.map(r => [r.steamId, { ...r }]));

  const missing = games.filter(g => !byId.has(g.id));
  if (missing.length > 0) {
    await prisma.gameScrape.createMany({
      data: missing.map(g => ({
        steamId: g.id,
        name: g.name,
        image: g.image,
        isGame: true,
      })),
      skipDuplicates: true,
    });
    for (const g of missing) {
      byId.set(g.id, {
        steamId: g.id,
        isGame: true,
        scrapedAt: null,
        claimedAt: null,
        failures: 0,
      });
    }
  }

  const now = Date.now();
  const staleBefore = now - STALE_AFTER_DAYS * 86400000;
  const staleCutoff = new Date(staleBefore);
  const isFresh = (r: Row) =>
    !!r.scrapedAt && r.scrapedAt.getTime() >= staleBefore;
  const claimExpiry = new Date(now - CLAIM_TTL_MS);
  const isLiveClaim = (r: Row) =>
    !!r.claimedAt && r.claimedAt.getTime() >= claimExpiry.getTime();

  const pending = [...byId.values()].filter(
    r => !isFresh(r) && !isLiveClaim(r)
  );

  let throttled = false;
  let errors = 0;
  let progressed = false;
  let attempted = 0;
  for (const row of pending) {
    if (attempted >= BATCH_SIZE) break;
    if (
      attempted > 0 &&
      Date.now() - start + REQUEST_DELAY_MS + SCRAPE_TIMEOUT_MS >
        BATCH_TIME_BUDGET_MS
    )
      break;

    const claim = await prisma.gameScrape.updateMany({
      where: {
        steamId: row.steamId,
        AND: [
          { OR: [{ claimedAt: null }, { claimedAt: { lt: claimExpiry } }] },
          { OR: [{ scrapedAt: null }, { scrapedAt: { lt: staleCutoff } }] },
        ],
      },
      data: { claimedAt: new Date() },
    });
    if (claim.count === 0) continue;

    try {
      if (attempted > 0) await sleep(REQUEST_DELAY_MS);
      attempted++;
      const result = await scrapeGame(row.steamId);
      if (result.status === 'retry') {
        if (result.reason === 'throttled') {
          throttled = true;
          break;
        }
        errors++;
        const failures = (row.failures ?? 0) + 1;
        if (failures >= MAX_SCRAPE_FAILURES) {
          const scrapedAt = new Date();
          await prisma.$transaction([
            prisma.gameRelation.deleteMany({
              where: { sourceSteamId: row.steamId },
            }),
            prisma.gameScrape.update({
              where: { steamId: row.steamId },
              data: { scrapedAt, failures: 0 },
            }),
          ]);
          row.scrapedAt = scrapedAt;
          row.failures = 0;
          progressed = true;
        } else {
          await prisma.gameScrape.update({
            where: { steamId: row.steamId },
            data: { failures },
          });
          row.failures = failures;
        }
        continue;
      }
      const scrapedAt = new Date();
      await prisma.$transaction([
        prisma.gameRelation.deleteMany({
          where: { sourceSteamId: row.steamId },
        }),
        prisma.gameRelation.createMany({
          data: result.related.map(r => ({
            sourceSteamId: row.steamId,
            relatedSteamId: r.steamId,
            relatedName: r.name,
            relatedImage: r.image,
          })),
          skipDuplicates: true,
        }),
        prisma.gameScrape.update({
          where: { steamId: row.steamId },
          data: { scrapedAt, isGame: result.isGame, failures: 0 },
        }),
      ]);
      row.scrapedAt = scrapedAt;
      row.isGame = result.isGame;
      row.failures = 0;
      progressed = true;
    } finally {
      await prisma.gameScrape.updateMany({
        where: { steamId: row.steamId },
        data: { claimedAt: null },
      });
    }
  }

  const retryable = throttled || (errors > 0 && !progressed);
  const counted = [...byId.values()].filter(r => r.isGame);
  const scanned = counted.filter(isFresh).length;
  const total = counted.length;
  const done = !retryable && scanned === total;

  if (done) {
    await prisma.user.update({
      where: { id: user.id },
      data: { similarSyncedAt: new Date() },
    });
  }

  return { scanned, total, done, privateLibrary: false, retryable };
}
