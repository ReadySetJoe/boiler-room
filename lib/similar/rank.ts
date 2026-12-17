import prisma from '../prisma'

export type Recommendation = {
  steamId: string
  name: string
  image: string
  url: string
  because: { steamId: string; name: string }[]
}

type Relation = { sourceSteamId: string; relatedSteamId: string; relatedName: string; relatedImage: string }
type Owned = { id: string; name: string }

export function rankRecommendations(relations: Relation[], owned: Owned[]): Recommendation[] {
  const ownedIndex = new Map(owned.map((g, i) => [g.id, i]))
  const acc = new Map<string, { name: string; image: string; sources: Set<string> }>()
  for (const r of relations) {
    if (!ownedIndex.has(r.sourceSteamId) || ownedIndex.has(r.relatedSteamId)) continue
    let e = acc.get(r.relatedSteamId)
    if (!e) {
      e = { name: r.relatedName, image: r.relatedImage, sources: new Set() }
      acc.set(r.relatedSteamId, e)
    }
    e.sources.add(r.sourceSteamId)
  }
  return [...acc.entries()]
    .map(([steamId, e]) => ({
      steamId,
      name: e.name,
      image: e.image,
      url: `https://store.steampowered.com/app/${steamId}`,
      because: [...e.sources]
        .sort((a, b) => ownedIndex.get(a)! - ownedIndex.get(b)!)
        .map(id => ({ steamId: id, name: owned[ownedIndex.get(id)!].name })),
    }))
    .sort((a, b) => b.because.length - a.because.length || a.name.localeCompare(b.name))
}

export async function getRecommendations(owned: Owned[]): Promise<Recommendation[]> {
  if (owned.length === 0) return []
  const relations = await prisma.gameRelation.findMany({
    where: { sourceSteamId: { in: owned.map(g => g.id) } },
  })
  return rankRecommendations(relations, owned)
}
