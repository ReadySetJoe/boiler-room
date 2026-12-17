import { JSDOM } from 'jsdom'

export interface RelatedGame {
  steamId: string
  name: string
  image: string
}

export interface ParsedStorePage {
  isGame: boolean
  hasBreadcrumbs: boolean
  related: RelatedGame[]
}

const EMPTY = (): ParsedStorePage => ({ isGame: false, hasBreadcrumbs: false, related: [] })

// Walk a balanced JSON object starting at `start` (which must be '{').
function extractJsonObject(text: string, start: number): string | null {
  let depth = 0
  let inStr = false
  for (let i = start; i < text.length; i++) {
    const c = text[i]
    if (inStr) {
      if (c === String.fromCharCode(92)) i++
      else if (c === '"') inStr = false
    } else if (c === '"') inStr = true
    else if (c === '{') depth++
    else if (c === '}' && --depth === 0) return text.slice(start, i + 1)
  }
  return null
}

function readAppData(doc: Document): Record<string, { name?: string; small_capsulev5?: string }> {
  for (const script of Array.from(doc.querySelectorAll<Element>('script'))) {
    const text = script.textContent ?? ''
    if (!text.includes('AddStoreItemDataSet')) continue
    const idx = text.indexOf('{', text.indexOf('AddStoreItemDataSet'))
    if (idx < 0) continue
    const json = extractJsonObject(text, idx)
    if (!json) continue
    try {
      return JSON.parse(json).rgApps ?? {}
    } catch {
      /* ignore */
    }
  }
  return {}
}

/**
 * Parses a Steam store app page.
 * - isGame: first breadcrumb is the games crumb (href has term= without category1=,
 *   OR its text is "All Games"; so not Software/Soundtracks/Demos/etc.)
 *   and the breadcrumbs do not contain a "Downloadable Content" (/dlc/) link.
 * - related: the "More like this" carousel (data-props.appIDs with navKey
 *   more_like_this_carousel), resolved to name/image via the page's
 *   GStoreItemData.AddStoreItemDataSet rgApps blob.
 * Never throws.
 */
export function parseStorePage(html: string): ParsedStorePage {
  try {
    if (typeof html !== 'string' || !html) return EMPTY()
    const doc: Document = new JSDOM(html).window.document

    const crumbs = Array.from(doc.querySelectorAll<Element>('.breadcrumbs a'))
    if (crumbs.length === 0) return EMPTY()
    const first = crumbs[0].getAttribute('href') ?? ''
    const isDlc = crumbs.some((a) => /\/dlc\/\d+/.test(a.getAttribute('href') ?? ''))
    const firstText = (crumbs[0].textContent ?? '').trim().toLowerCase()
    const isGamesCrumb =
      (/[?&]term=/.test(first) && !/category1=/.test(first)) || firstText === 'all games'
    const isGame = isGamesCrumb && !isDlc
    if (!isGame) return { isGame: false, hasBreadcrumbs: true, related: [] }

    let ids: unknown[] = []
    for (const el of Array.from(doc.querySelectorAll<Element>('[data-featuretarget="storeitems-carousel"]'))) {
      try {
        const props = JSON.parse(el.getAttribute('data-props') ?? '')
        if (props?.navKey === 'more_like_this_carousel' && Array.isArray(props.appIDs)) {
          ids = props.appIDs
          break
        }
      } catch {
        /* ignore malformed carousel */
      }
    }
    if (ids.length === 0) return { isGame: true, hasBreadcrumbs: true, related: [] }

    const apps = readAppData(doc)
    const seen = new Set<string>()
    const related: RelatedGame[] = []
    for (const raw of ids) {
      const steamId = String(raw)
      if (!/^\d+$/.test(steamId) || seen.has(steamId)) continue
      const name = apps[steamId]?.name?.trim()
      if (!name) continue
      seen.add(steamId)
      related.push({
        steamId,
        name,
        image:
          apps[steamId]?.small_capsulev5 ??
          `https://cdn.akamai.steamstatic.com/steam/apps/${steamId}/header.jpg`,
      })
    }
    return { isGame: true, hasBreadcrumbs: true, related }
  } catch {
    return EMPTY()
  }
}
