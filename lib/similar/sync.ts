import prisma from '../prisma';
import { fetchOwnedGames } from './library';
import { scrapeGame } from './scrape';
import {
  BATCH_SIZE,
  CLAIM_TTL_MS,
  REQUEST_DELAY_MS,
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
};

const sleep = (ms: number) => new Promise<void>(r => setTimeout(r, ms));

export async function syncBatch(
  user: { id: string; steamId: string },
  opts: { restart?: boolean } = {}
): Promise<SyncProgress> {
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

  await prisma.gameScrape.createMany({
    data: games.map(g => ({
      steamId: g.id,
      name: g.name,
      image: g.image,
      isGame: true,
    })),
    skipDuplicates: true,
  });

  const ids = games.map(g => g.id);
  const rows: Row[] = await prisma.gameScrape.findMany({
    where: { steamId: { in: ids } },
  });
  const byId = new Map(rows.map(r => [r.steamId, { ...r }]));

  const now = Date.now();
  const staleBefore = now - STALE_AFTER_DAYS * 86400000;
  const isFresh = (r: Row) =>
    !!r.scrapedAt && r.scrapedAt.getTime() >= staleBefore;
  const claimExpiry = new Date(now - CLAIM_TTL_MS);
  const isLiveClaim = (r: Row) =>
    !!r.claimedAt && r.claimedAt.getTime() >= claimExpiry.getTime();

  const pending = [...byId.values()].filter(
    r => r.isGame && !isFresh(r) && !isLiveClaim(r)
  );

  let retryable = false;
  let scrapedCount = 0;
  for (const row of pending) {
    if (scrapedCount >= BATCH_SIZE) break;

    const claim = await prisma.gameScrape.updateMany({
      where: {
        steamId: row.steamId,
        OR: [{ claimedAt: null }, { claimedAt: { lt: claimExpiry } }],
      },
      data: { claimedAt: new Date() },
    });
    if (claim.count === 0) continue;

    try {
      if (scrapedCount > 0) await sleep(REQUEST_DELAY_MS);
      scrapedCount++;
      const result = await scrapeGame(row.steamId);
      if (result.status === 'retry') {
        retryable = true;
        break;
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
          data: { scrapedAt, isGame: result.isGame },
        }),
      ]);
      row.scrapedAt = scrapedAt;
      row.isGame = result.isGame;
    } finally {
      await prisma.gameScrape.updateMany({
        where: { steamId: row.steamId },
        data: { claimedAt: null },
      });
    }
  }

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
