import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('next-auth', () => ({ getServerSession: vi.fn() }))
vi.mock('../../pages/api/auth/[...nextauth]', () => ({ authOptions: vi.fn(() => ({})) }))
vi.mock('../../lib/prisma', () => ({ default: { user: { findUnique: vi.fn() } } }))
vi.mock('../../lib/similar/sync', () => ({ syncBatch: vi.fn() }))
vi.mock('../../lib/similar/rank', () => ({ getRecommendations: vi.fn() }))
vi.mock('../../lib/similar/library', () => ({ fetchOwnedGames: vi.fn() }))

import { getServerSession } from 'next-auth'
import prisma from '../../lib/prisma'
import { syncBatch } from '../../lib/similar/sync'
import { getRecommendations as rank } from '../../lib/similar/rank'
import { fetchOwnedGames } from '../../lib/similar/library'
import { getRecommendations, getSimilarStatus, syncSimilarGames } from '../../graphql/resolvers/similar'

const ctx: any = { req: {}, res: {} }
const find = () => (prisma as any).user.findUnique as ReturnType<typeof vi.fn>
const progress = { scanned: 1, total: 2, done: false, privateLibrary: false, retryable: false }
const call = (fn: any, args: any = {}) => fn({}, args, ctx, {} as any)

beforeEach(() => {
  vi.mocked(getServerSession).mockReset().mockResolvedValue({ user: { id: 'u1' } } as any)
  find().mockReset().mockResolvedValue({ id: 'u1', steamId: '765', similarSyncedAt: null })
  vi.mocked(syncBatch).mockReset().mockResolvedValue(progress)
  vi.mocked(rank).mockReset().mockResolvedValue([])
  vi.mocked(fetchOwnedGames).mockReset().mockResolvedValue([])
})

const expectNoWork = () => {
  expect(syncBatch).not.toHaveBeenCalled()
  expect(rank).not.toHaveBeenCalled()
  expect(fetchOwnedGames).not.toHaveBeenCalled()
}

const ops: [string, any][] = [
  ['getRecommendations', getRecommendations],
  ['getSimilarStatus', getSimilarStatus],
  ['syncSimilarGames', syncSimilarGames],
]

describe.each(ops)('%s auth', (_n, fn) => {
  it('rejects when unauthenticated', async () => {
    vi.mocked(getServerSession).mockResolvedValue(null)
    await expect(call(fn)).rejects.toMatchObject({ extensions: { code: 'UNAUTHENTICATED' } })
    expectNoWork()
  })
  it('rejects when user has no steamId', async () => {
    find().mockResolvedValue({ id: 'u1', steamId: null, similarSyncedAt: null })
    await expect(call(fn)).rejects.toMatchObject({ extensions: { code: 'UNAUTHENTICATED' } })
    expectNoWork()
  })
})

describe('syncSimilarGames', () => {
  it('passes restart through and returns progress', async () => {
    expect(await call(syncSimilarGames, { restart: true })).toEqual(progress)
    expect(syncBatch).toHaveBeenCalledWith({ id: 'u1', steamId: '765' }, { restart: true })
  })
})

describe('getSimilarStatus', () => {
  it('synced false when never synced', async () => {
    expect(await call(getSimilarStatus)).toEqual({ synced: false })
  })
  it('synced true when similarSyncedAt set', async () => {
    find().mockResolvedValue({ id: 'u1', steamId: '765', similarSyncedAt: new Date() })
    expect(await call(getSimilarStatus)).toEqual({ synced: true })
  })
})

describe('getRecommendations', () => {
  it('returns [] for empty library', async () => {
    expect(await call(getRecommendations)).toEqual([])
    expect(rank).not.toHaveBeenCalled()
  })
  it('uses session steamId, ignoring arguments, and maps result', async () => {
    const owned = [{ id: '1', name: 'A', image: 'i', playtime: 600 }]
    vi.mocked(fetchOwnedGames).mockResolvedValue(owned as any)
    vi.mocked(rank).mockResolvedValue([
      { steamId: '9', name: 'R', image: 'ri', url: 'u', because: [{ steamId: '1', name: 'A' }] },
    ] as any)
    const out = await call(getRecommendations, { steamId: 'evil' })
    expect(fetchOwnedGames).toHaveBeenCalledWith('765')
    expect(rank).toHaveBeenCalledWith([{ id: '1', name: 'A', playtime: 600 }])
    expect(out).toEqual([{ id: '9', name: 'R', image: 'ri', url: 'u', because: [{ id: '1', name: 'A' }] }])
  })
})

describe('session lookup and restart default', () => {
  it('passes context req and res to getServerSession', async () => {
    await call(getSimilarStatus)
    const args = vi.mocked(getServerSession).mock.calls[0]
    expect(args[0]).toBe(ctx.req)
    expect(args[1]).toBe(ctx.res)
  })
  it('passes restart undefined to syncBatch when omitted', async () => {
    await call(syncSimilarGames, {})
    expect(syncBatch).toHaveBeenCalledWith({ id: 'u1', steamId: '765' }, { restart: undefined })
  })
})
