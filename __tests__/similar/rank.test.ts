import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('../../lib/prisma', () => ({ default: { gameRelation: { findMany: vi.fn() } } }))

import prisma from '../../lib/prisma'
import { rankRecommendations, getRecommendations } from '../../lib/similar/rank'

const rel = (s: string, r: string, n = `N${r}`, i = `img${r}`) => ({
  sourceSteamId: s, relatedSteamId: r, relatedName: n, relatedImage: i,
})
const owned = [{ id: '1', name: 'One' }, { id: '2', name: 'Two' }, { id: '3', name: 'Three' }]

describe('rankRecommendations', () => {
  it('returns [] for empty input', () => {
    expect(rankRecommendations([], owned)).toEqual([])
    expect(rankRecommendations([rel('1', '9')], [])).toEqual([])
  })
  it('orders by count desc then name asc, with url', () => {
    const out = rankRecommendations(
      [rel('1', '10', 'Zed'), rel('1', '11', 'Alpha'), rel('2', '10', 'Zed'), rel('1', '12', 'Beta')],
      owned,
    )
    expect(out.map(r => r.steamId)).toEqual(['10', '11', '12'])
    expect(out[0].url).toBe('https://store.steampowered.com/app/10')
    expect(out[0].image).toBe('img10')
  })
  it('excludes owned games as recommendations', () => {
    const out = rankRecommendations([rel('1', '2'), rel('1', '9')], owned)
    expect(out.map(r => r.steamId)).toEqual(['9'])
  })
  it('because lists owned sources only, deduped, in library order', () => {
    const out = rankRecommendations(
      [rel('3', '9'), rel('2', '9'), rel('2', '9'), rel('77', '9')],
      owned,
    )
    expect(out).toHaveLength(1)
    expect(out[0].because).toEqual([{ steamId: '2', name: 'Two' }, { steamId: '3', name: 'Three' }])
  })
  it('ignores sources not owned', () => {
    expect(rankRecommendations([rel('77', '9')], owned)).toEqual([])
  })
  it('uses first row name/image when they differ', () => {
    const out = rankRecommendations([rel('1', '9', 'First', 'a'), rel('2', '9', 'Second', 'b')], owned)
    expect(out[0].name).toBe('First')
    expect(out[0].image).toBe('a')
  })
})

describe('getRecommendations', () => {
  beforeEach(() => {
    vi.mocked(prisma.gameRelation.findMany).mockReset()
  })
  it('returns [] without querying when owned is empty', async () => {
    expect(await getRecommendations([])).toEqual([])
    expect(prisma.gameRelation.findMany).not.toHaveBeenCalled()
  })
  it('queries by owned ids and returns ranked output', async () => {
    vi.mocked(prisma.gameRelation.findMany).mockResolvedValue([rel('1', '9'), rel('2', '9')] as any)
    const out = await getRecommendations(owned)
    expect(prisma.gameRelation.findMany).toHaveBeenCalledWith({ where: { sourceSteamId: { in: ['1', '2', '3'] } } })
    expect(out).toEqual(rankRecommendations([rel('1', '9'), rel('2', '9')], owned))
    expect(out[0].because).toHaveLength(2)
  })
})
