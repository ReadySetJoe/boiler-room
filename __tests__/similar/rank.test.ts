import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('../../lib/prisma', () => ({ default: { gameRelation: { findMany: vi.fn() } } }))

import prisma from '../../lib/prisma'
import { rankRecommendations, getRecommendations, playtimeWeight } from '../../lib/similar/rank'

const rel = (s: string, r: string, n = `N${r}`, i = `img${r}`) => ({
  sourceSteamId: s, relatedSteamId: r, relatedName: n, relatedImage: i,
})
// playtime is in minutes (Steam's playtime_forever); 600 = 10 hours, equal weight for all
const owned = [
  { id: '1', name: 'One', playtime: 600 },
  { id: '2', name: 'Two', playtime: 600 },
  { id: '3', name: 'Three', playtime: 600 },
]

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
  it('because lists owned sources only, deduped, most-played first', () => {
    const played = [
      { id: '1', name: 'One', playtime: 600 },
      { id: '2', name: 'Two', playtime: 6000 },
      { id: '3', name: 'Three', playtime: 1200 },
    ]
    const out = rankRecommendations(
      [rel('3', '9'), rel('2', '9'), rel('2', '9'), rel('77', '9')],
      played,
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

describe('playtimeWeight', () => {
  it('is 0 under 2 hours', () => {
    expect(playtimeWeight(0)).toBe(0)
    expect(playtimeWeight(119)).toBe(0)
  })
  it('is log2(1 + hours) from 2 hours up', () => {
    expect(playtimeWeight(120)).toBeCloseTo(Math.log2(3))
    expect(playtimeWeight(60 * 7)).toBeCloseTo(3) // 7h -> log2(8)
    expect(playtimeWeight(60 * 1023)).toBeCloseTo(10)
  })
  it('grows with playtime', () => {
    expect(playtimeWeight(6000)).toBeGreaterThan(playtimeWeight(600))
  })
})

describe('rankRecommendations playtime weighting', () => {
  const lib = [
    { id: '1', name: 'Loved', playtime: 60 * 200 },
    { id: '2', name: 'Meh', playtime: 60 * 3 },
    { id: '3', name: 'Unplayed', playtime: 0 },
    { id: '4', name: 'Tried', playtime: 119 },
  ]
  it('a recommendation from one heavily played game outranks one from two lightly played games', () => {
    const out = rankRecommendations(
      [rel('1', '10', 'FromLoved'), rel('2', '11', 'FromMeh'), rel('4', '11', 'FromMeh')],
      lib,
    )
    expect(out.map(r => r.steamId)).toEqual(['10', '11'])
  })
  it('games under 2 hours are excluded from because and add no score', () => {
    const out = rankRecommendations([rel('2', '10'), rel('3', '10'), rel('4', '10')], lib)
    expect(out[0].because).toEqual([{ steamId: '2', name: 'Meh' }])
  })
  it('drops recommendations whose only sources are under 2 hours', () => {
    const out = rankRecommendations([rel('3', '10'), rel('4', '11'), rel('1', '12')], lib)
    expect(out.map(r => r.steamId)).toEqual(['12'])
  })
  it('breaks score ties by name', () => {
    const out = rankRecommendations([rel('1', '10', 'Zed'), rel('1', '11', 'Alpha')], lib)
    expect(out.map(r => r.name)).toEqual(['Alpha', 'Zed'])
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
