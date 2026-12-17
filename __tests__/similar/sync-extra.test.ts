import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

vi.mock('../../lib/prisma', () => ({ default: {} }))
vi.mock('../../lib/similar/library', () => ({ fetchOwnedGames: vi.fn() }))
vi.mock('../../lib/similar/scrape', () => ({ scrapeGame: vi.fn() }))

import prisma from '../../lib/prisma'
import { fetchOwnedGames } from '../../lib/similar/library'
import { scrapeGame } from '../../lib/similar/scrape'
import { syncBatch } from '../../lib/similar/sync'
import {
  STALE_AFTER_DAYS,
  MAX_SCRAPE_FAILURES,
  BATCH_TIME_BUDGET_MS,
} from '../../lib/similar/constants'

type Row = { steamId: string; name: string; image: string; isGame: boolean; scrapedAt: Date | null; claimedAt: Date | null; failures: number }
let scrapes: Map<string, Row>
let relations: any[]
const user = { id: 'u1', steamId: '76561' }
const lib = (n: number) => Array.from({ length: n }, (_, i) => ({ id: String(i + 1), name: `G${i + 1}`, image: 'img', playtime: 0 }))
const ok = (related: any[] = [], isGame = true) => ({ status: 'ok' as const, isGame, related })
const daysAgo = (d: number) => new Date(Date.now() - d * 86400000)
function seed(id: string, p: Partial<Row>) {
  scrapes.set(id, { steamId: id, name: 'n', image: 'i', isGame: true, scrapedAt: null, claimedAt: null, failures: 0, ...p })
}

beforeEach(() => {
  vi.useFakeTimers()
  scrapes = new Map(); relations = []
  const p = prisma as any
  p.user = { update: vi.fn(async () => ({})) }
  p.gameScrape = {
    createMany: vi.fn(async ({ data }: any) => {
      for (const d of data) if (!scrapes.has(d.steamId)) scrapes.set(d.steamId, { scrapedAt: null, claimedAt: null, failures: 0, ...d })
      return {}
    }),
    findMany: vi.fn(async ({ where }: any) => [...scrapes.values()].filter(r => where.steamId.in.includes(r.steamId)).map(r => ({ ...r }))),
    updateMany: vi.fn(async ({ where, data }: any) => {
      const r = scrapes.get(where.steamId)!
      if (where.AND) {
        const lt = where.AND[0].OR[1].claimedAt.lt as Date
        if (!(r.claimedAt === null || r.claimedAt < lt)) return { count: 0 }
      }
      r.claimedAt = data.claimedAt
      return { count: 1 }
    }),
    update: vi.fn(async ({ where, data }: any) => { Object.assign(scrapes.get(where.steamId)!, data); return {} }),
  }
  p.gameRelation = {
    deleteMany: vi.fn(async ({ where }: any) => { relations = relations.filter(r => r.sourceSteamId !== where.sourceSteamId); return {} }),
    createMany: vi.fn(async ({ data }: any) => { relations.push(...data); return {} }),
  }
  p.$transaction = vi.fn(async (ops: Promise<any>[]) => Promise.all(ops))
  vi.mocked(fetchOwnedGames).mockReset()
  vi.mocked(scrapeGame).mockReset()
})
afterEach(() => vi.useRealTimers())

const run = async () => {
  const pr = syncBatch(user)
  await vi.runAllTimersAsync()
  return pr
}

describe('syncBatch failures, staleness, budget', () => {
  it('error result records a failure and continues the batch', async () => {
    vi.mocked(fetchOwnedGames).mockResolvedValue(lib(3))
    vi.mocked(scrapeGame)
      .mockResolvedValueOnce({ status: 'retry', reason: 'error' })
      .mockResolvedValue(ok())
    const r = await run()
    expect(scrapeGame).toHaveBeenCalledTimes(3)
    expect(scrapes.get('1')!.failures).toBe(1)
    expect(scrapes.get('1')!.scrapedAt).toBeNull()
    expect(scrapes.get('1')!.claimedAt).toBeNull()
    expect(r).toMatchObject({ scanned: 2, total: 3, retryable: false, done: false })
  })

  it('error with no progress at all is retryable', async () => {
    vi.mocked(fetchOwnedGames).mockResolvedValue(lib(2))
    vi.mocked(scrapeGame).mockResolvedValue({ status: 'retry', reason: 'error' })
    const r = await run()
    expect(scrapeGame).toHaveBeenCalledTimes(2)
    expect(r).toMatchObject({ retryable: true, done: false, scanned: 0 })
  })

  it('stamps the game with no relations after MAX_SCRAPE_FAILURES errors', async () => {
    vi.mocked(fetchOwnedGames).mockResolvedValue(lib(1))
    seed('1', { failures: MAX_SCRAPE_FAILURES - 1 })
    relations.push({ sourceSteamId: '1', relatedSteamId: '5', relatedName: 'x', relatedImage: 'y' })
    vi.mocked(scrapeGame).mockResolvedValue({ status: 'retry', reason: 'error' })
    const r = await run()
    expect(scrapes.get('1')!.scrapedAt).toBeInstanceOf(Date)
    expect(scrapes.get('1')!.failures).toBe(0)
    expect(relations).toEqual([])
    expect(r).toMatchObject({ scanned: 1, total: 1, done: true, retryable: false })
  })

  it('successful scrape resets failures', async () => {
    vi.mocked(fetchOwnedGames).mockResolvedValue(lib(1))
    seed('1', { failures: 2 })
    vi.mocked(scrapeGame).mockResolvedValue(ok())
    await run()
    expect(scrapes.get('1')!.failures).toBe(0)
  })

  it('re-selects a stale isGame=false row', async () => {
    vi.mocked(fetchOwnedGames).mockResolvedValue(lib(2))
    seed('1', { isGame: false, scrapedAt: daysAgo(STALE_AFTER_DAYS + 1) })
    seed('2', { isGame: false, scrapedAt: daysAgo(1) })
    vi.mocked(scrapeGame).mockResolvedValue(ok())
    await run()
    expect(vi.mocked(scrapeGame).mock.calls.map(c => c[0])).toEqual(['1'])
    expect(scrapes.get('1')!.isGame).toBe(true)
  })

  it('always attempts one game even when the budget is already spent', async () => {
    vi.mocked(fetchOwnedGames).mockImplementation(async () => {
      vi.setSystemTime(Date.now() + BATCH_TIME_BUDGET_MS)
      return lib(4)
    })
    vi.mocked(scrapeGame).mockResolvedValue(ok())
    const r = await run()
    expect(scrapeGame).toHaveBeenCalledTimes(1)
    expect(r).toMatchObject({ retryable: false, done: false, scanned: 1, total: 4 })
  })

  it('stops mid-batch when the time budget would be exceeded', async () => {
    vi.mocked(fetchOwnedGames).mockResolvedValue(lib(4))
    vi.mocked(scrapeGame).mockImplementation(async () => {
      vi.setSystemTime(Date.now() + 2500)
      return ok()
    })
    const r = await run()
    expect(scrapeGame).toHaveBeenCalledTimes(2)
    expect(r.retryable).toBe(false)
  })

  it('does not createMany when every library row exists', async () => {
    vi.mocked(fetchOwnedGames).mockResolvedValue(lib(2))
    seed('1', { scrapedAt: new Date() }); seed('2', { scrapedAt: new Date() })
    await run()
    expect((prisma as any).gameScrape.createMany).not.toHaveBeenCalled()
  })

  it('createMany only the missing rows', async () => {
    vi.mocked(fetchOwnedGames).mockResolvedValue(lib(2))
    seed('1', { scrapedAt: new Date() })
    vi.mocked(scrapeGame).mockResolvedValue(ok())
    await run()
    const data = (prisma as any).gameScrape.createMany.mock.calls[0][0].data
    expect(data.map((d: any) => d.steamId)).toEqual(['2'])
  })

  it('claim where requires the game to still be pending', async () => {
    vi.mocked(fetchOwnedGames).mockResolvedValue(lib(1))
    vi.mocked(scrapeGame).mockResolvedValue(ok())
    await run()
    const call = (prisma as any).gameScrape.updateMany.mock.calls.find((c: any) => c[0].where.AND)
    const [claimOr, pendingOr] = call[0].where.AND
    expect(claimOr.OR[0]).toEqual({ claimedAt: null })
    expect(pendingOr.OR[0]).toEqual({ scrapedAt: null })
    expect(pendingOr.OR[1].scrapedAt.lt).toBeInstanceOf(Date)
  })
})
