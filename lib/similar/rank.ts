import prisma from '../prisma'
import { MIN_PLAYTIME_HOURS } from './constants'

export type Recommendation = {
  steamId: string
  name: string
  image: string
  url: string
  because: { steamId: string; name: string }[]
}

type Relation = { sourceSteamId: string; relatedSteamId: string; relatedName: string; relatedImage: string }
// playtime is in minutes (Steam's playtime_forever)
type Owned = { id: string; name: string; playtime: number }

// A game's vote for its similar games: nothing below MIN_PLAYTIME_HOURS,
// then log-scaled so one huge favorite doesn't drown out everything else.
export function playtimeWeight(playtimeMinutes: number): number {
  const hours = playtimeMinutes / 60
  return hours < MIN_PLAYTIME_HOURS ? 0 : Math.log2(1 + hours)
}

export function rankRecommendations(relations: Relation[], owned: Owned[]): Recommendation[] {
  const ownedById = new Map(owned.map(g => [g.id, g]))
  const acc = new Map<string, { name: string; image: string; sources: Set<string> }>()
  for (const r of relations) {
    if (!ownedById.has(r.sourceSteamId) || ownedById.has(r.relatedSteamId)) continue
    if (playtimeWeight(ownedById.get(r.sourceSteamId)!.playtime) === 0) continue
    let e = acc.get(r.relatedSteamId)
    if (!e) {
      e = { name: r.relatedName, image: r.relatedImage, sources: new Set() }
      acc.set(r.relatedSteamId, e)
    }
    e.sources.add(r.sourceSteamId)
  }
  return [...acc.entries()]
    .map(([steamId, e]) => {
      const sources = [...e.sources]
        .map(id => ownedById.get(id)!)
        .sort((a, b) => b.playtime - a.playtime)
      return {
        score: sources.reduce((sum, g) => sum + playtimeWeight(g.playtime), 0),
        rec: {
          steamId,
          name: e.name,
          image: e.image,
          url: `https://store.steampowered.com/app/${steamId}`,
          because: sources.map(g => ({ steamId: g.id, name: g.name })),
        },
      }
    })
    .sort((a, b) => b.score - a.score || a.rec.name.localeCompare(b.rec.name))
    .map(x => x.rec)
}

export async function getRecommendations(owned: Owned[]): Promise<Recommendation[]> {
  if (owned.length === 0) return []
  const relations = await prisma.gameRelation.findMany({
    where: { sourceSteamId: { in: owned.map(g => g.id) } },
  })
  return rankRecommendations(relations, owned)
}
