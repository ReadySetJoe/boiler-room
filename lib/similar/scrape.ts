import axios from 'axios'
import { SCRAPE_TIMEOUT_MS } from './constants'
import { parseStorePage, type RelatedGame } from './parse'

export type Related = RelatedGame
export type ScrapeResult =
  | { status: 'ok'; isGame: boolean; related: Related[] }
  | { status: 'retry'; reason: 'throttled' | 'error' }

const delisted = (): ScrapeResult => ({ status: 'ok', isGame: false, related: [] })
const COOKIE =
  'birthtime=568022401; lastagecheckage=1-0-1988; mature_content=1; wants_mature_content=1'
const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36'

export async function scrapeGame(steamId: string): Promise<ScrapeResult> {
  if (!/^\d+$/.test(steamId)) return delisted()
  try {
    const res = await axios.get<string>(
      `https://store.steampowered.com/app/${steamId}/?l=english&cc=us`,
      {
        headers: { Cookie: COOKIE, 'User-Agent': UA },
        timeout: SCRAPE_TIMEOUT_MS,
        validateStatus: () => true,
        responseType: 'text',
      },
    )
    const s = res.status
    if (s === 429 || s === 403) return { status: 'retry', reason: 'throttled' }
    if (s >= 500) return { status: 'retry', reason: 'error' }
    if (s < 200 || s >= 300) return delisted()
    const finalUrl: string = res.request?.res?.responseUrl ?? ''
    if (finalUrl.includes('/agecheck')) return { status: 'retry', reason: 'error' }
    if (finalUrl && !/\/app\/\d+/.test(finalUrl)) return delisted()
    const parsed = parseStorePage(String(res.data))
    if (!parsed.hasBreadcrumbs) return { status: 'retry', reason: 'error' }
    return { status: 'ok', isGame: parsed.isGame, related: parsed.related }
  } catch {
    return { status: 'retry', reason: 'error' }
  }
}
