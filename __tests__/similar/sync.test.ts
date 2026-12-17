import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

vi.mock('../../lib/prisma', () => ({ default: {} }))
vi.mock('../../lib/similar/library', () => ({ fetchOwnedGames: vi.fn() }))
vi.mock('../../lib/similar/scrape', () => ({ scrapeGame: vi.fn() }))

import prisma from '../../lib/prisma'
import { fetchOwnedGames } from '../../lib/similar/library'
import { scrapeGame } from '../../lib/similar/scrape'
import { syncBatch } from '../../lib/similar/sync'
import { BATCH_SIZE, STALE_AFTER_DAYS, CLAIM_TTL_MS, MAX_SCRAPE_FAILURES, BATCH_TIME_BUDGET_MS } from '../../lib/similar/constants'

type Row = { steamId: string; name: string; image: string; isGame: boolean; scrapedAt: Date | null; claimedAt: Date | null; failures: number }
let scrapes: Map<string, Row>
let relations: any[]
let userUpdates: any[]
let claimLog: string[]
const user = { id: 'u1', steamId: '76561' }
const lib = (n: number) => Array.from({ length: n }, (_, i) => ({ id: String(i + 1), name: `G${i + 1}`, image: 'img', playtime: 0 }))
const ok = (related: any[] = [{ steamId: '99', name: 'R', image: 'ri' }], isGame = true) => ({ status: 'ok' as const, isGame, related })
const daysAgo = (d: number) => new Date(Date.now() - d * 86400000)

function seed(id: string, p: Partial<Row>) {
  scrapes.set(id, { steamId: id, name: 'n', image: 'i', isGame: true, scrapedAt: null, claimedAt: null, failures: 0, ...p })
}

beforeEach(() => {
  vi.useFakeTimers()
  scrapes = new Map(); relations = []; userUpdates = []; claimLog = []
  const p = prisma as any
  p.user = { update: vi.fn(async (a: any) => { userUpdates.push(a.data); return {} }) }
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
        claimLog.push('claim:' + r.steamId)
      } else claimLog.push('release:' + r.steamId)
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

const run = async (opts?: any) => {
  const pr = syncBatch(user, opts)
  await vi.runAllTimersAsync()
  return pr
}

describe('syncBatch', () => {
  it('empty library is private and never marks synced', async () => {
    vi.mocked(fetchOwnedGames).mockResolvedValue([])
    const r = await run()
    expect(r).toMatchObject({ privateLibrary: true, done: false })
    expect(userUpdates).toEqual([])
  })

  it('scrapes exactly BATCH_SIZE of 10 and persists relations', async () => {
    vi.mocked(fetchOwnedGames).mockResolvedValue(lib(10))
    vi.mocked(scrapeGame).mockResolvedValue(ok())
    const r = await run()
    expect(scrapeGame).toHaveBeenCalledTimes(BATCH_SIZE)
    expect(r).toMatchObject({ scanned: 4, total: 10, done: false, retryable: false })
    expect(relations).toHaveLength(BATCH_SIZE)
    expect([...scrapes.values()].filter(s => s.scrapedAt).length).toBe(4)
    expect(userUpdates).toEqual([])
  })

  it('stamps a game with zero relations', async () => {
    vi.mocked(fetchOwnedGames).mockResolvedValue(lib(1))
    vi.mocked(scrapeGame).mockResolvedValue(ok([]))
    const r = await run()
    expect(scrapes.get('1')!.scrapedAt).toBeInstanceOf(Date)
    expect(r.done).toBe(true)
  })

  it('records isGame false and excludes from total', async () => {
    vi.mocked(fetchOwnedGames).mockResolvedValue(lib(2))
    vi.mocked(scrapeGame).mockImplementation(async id => (id === '1' ? ok([], false) : ok([])))
    const r = await run()
    expect(scrapes.get('1')!.isGame).toBe(false)
    expect(r).toMatchObject({ total: 1, scanned: 1, done: true })
  })

  it('throttled stops the batch, does not stamp, keeps earlier relations', async () => {
    vi.mocked(fetchOwnedGames).mockResolvedValue(lib(5))
    vi.mocked(scrapeGame).mockResolvedValueOnce(ok()).mockResolvedValueOnce({ status: 'retry', reason: 'throttled' })
    const r = await run()
    expect(scrapeGame).toHaveBeenCalledTimes(2)
    expect(r).toMatchObject({ retryable: true, done: false, scanned: 1 })
    expect(scrapes.get('2')!.scrapedAt).toBeNull()
    expect(scrapes.get('2')!.claimedAt).toBeNull()
    expect(claimLog).toEqual(['claim:1', 'release:1', 'claim:2', 'release:2'])
    const claimCall = (prisma as any).gameScrape.updateMany.mock.calls.find((c: any) => c[0].where.steamId === '2' && c[0].where.AND)
    expect(claimCall[0].where.AND).toHaveLength(2)
    expect(scrapes.get('1')!.scrapedAt).toBeInstanceOf(Date)
    expect(relations).toEqual([expect.objectContaining({ sourceSteamId: '1' })])
    expect(userUpdates).toEqual([])
  })

  it('releases claim when scrape throws', async () => {
    vi.mocked(fetchOwnedGames).mockResolvedValue(lib(1))
    vi.mocked(scrapeGame).mockRejectedValue(new Error('boom'))
    const pr = syncBatch(user)
    const assertion = expect(pr).rejects.toThrow('boom')
    await vi.runAllTimersAsync()
    await assertion
    expect(scrapes.get('1')!.claimedAt).toBeNull()
    expect(scrapes.get('1')!.scrapedAt).toBeNull()
    expect(claimLog).toEqual(['claim:1', 'release:1'])
  })

  it('replaces relations inside one $transaction per scraped game', async () => {
    vi.mocked(fetchOwnedGames).mockResolvedValue(lib(2))
    vi.mocked(scrapeGame).mockResolvedValue(ok())
    const p = prisma as any
    p.$transaction.mockImplementation(async (ops: Promise<any>[]) => {
      expect(ops).toHaveLength(3)
      expect(p.gameRelation.deleteMany).toHaveBeenCalledTimes(p.$transaction.mock.calls.length)
      expect(p.gameRelation.createMany).toHaveBeenCalledTimes(p.$transaction.mock.calls.length)
      return Promise.all(ops)
    })
    await run()
    expect(p.$transaction).toHaveBeenCalledTimes(2)
    expect(p.gameRelation.deleteMany.mock.calls.map((c: any) => c[0].where.sourceSteamId)).toEqual(['1', '2'])
    expect(p.gameRelation.createMany.mock.calls[0][0].skipDuplicates).toBe(true)
  })

  it('skips fresh games and selects stale ones', async () => {
    vi.mocked(fetchOwnedGames).mockResolvedValue(lib(2))
    seed('1', { scrapedAt: daysAgo(STALE_AFTER_DAYS - 1) })
    seed('2', { scrapedAt: daysAgo(STALE_AFTER_DAYS + 1) })
    vi.mocked(scrapeGame).mockResolvedValue(ok([]))
    await run()
    expect(vi.mocked(scrapeGame).mock.calls.map(c => c[0])).toEqual(['2'])
  })

  it('skips live-claimed games, not done; claims conditionally and releases', async () => {
    vi.mocked(fetchOwnedGames).mockResolvedValue(lib(2))
    seed('1', { claimedAt: new Date(Date.now() - CLAIM_TTL_MS / 2) })
    vi.mocked(scrapeGame).mockResolvedValue(ok([]))
    const r = await run()
    expect(vi.mocked(scrapeGame).mock.calls.map(c => c[0])).toEqual(['2'])
    expect(r).toMatchObject({ done: false, scanned: 1, total: 2, retryable: false })
    expect(claimLog).toEqual(['claim:2', 'release:2'])
    expect(userUpdates).toEqual([])
  })

  it('takes over an expired claim', async () => {
    vi.mocked(fetchOwnedGames).mockResolvedValue(lib(1))
    seed('1', { claimedAt: new Date(Date.now() - CLAIM_TTL_MS - 1000) })
    vi.mocked(scrapeGame).mockResolvedValue(ok([]))
    await run()
    expect(scrapeGame).toHaveBeenCalledTimes(1)
  })

  it('skips a game when the atomic claim loses the race', async () => {
    vi.mocked(fetchOwnedGames).mockResolvedValue(lib(2))
    vi.mocked(scrapeGame).mockResolvedValue(ok([]))
    const um = (prisma as any).gameScrape.updateMany
    const orig = um.getMockImplementation()!
    um.mockImplementation(async (a: any) => (a.where.AND && a.where.steamId === '1' ? { count: 0 } : orig(a)))
    await run()
    expect(vi.mocked(scrapeGame).mock.calls.map(c => c[0])).toEqual(['2'])
  })

  it('waits REQUEST_DELAY_MS between requests but not before the first', async () => {
    vi.mocked(fetchOwnedGames).mockResolvedValue(lib(2))
    vi.mocked(scrapeGame).mockResolvedValue(ok([]))
    const pr = syncBatch(user)
    await vi.advanceTimersByTimeAsync(0)
    expect(scrapeGame).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(999)
    expect(scrapeGame).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(1)
    expect(scrapeGame).toHaveBeenCalledTimes(2)
    await pr
  })

  it('sets similarSyncedAt and returns done when nothing remains', async () => {
    vi.mocked(fetchOwnedGames).mockResolvedValue(lib(2))
    seed('1', { scrapedAt: new Date() }); seed('2', { scrapedAt: new Date() })
    const r = await run()
    expect(r).toMatchObject({ done: true, scanned: 2, total: 2 })
    expect(scrapeGame).not.toHaveBeenCalled()
    expect(userUpdates[0].similarSyncedAt).toBeInstanceOf(Date)
  })

  it('restart clears similarSyncedAt first', async () => {
    vi.mocked(fetchOwnedGames).mockResolvedValue(lib(1))
    seed('1', { scrapedAt: new Date() })
    await run({ restart: true })
    expect(userUpdates[0]).toEqual({ similarSyncedAt: null })
  })
})
