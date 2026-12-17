import { describe, it, expect, vi, beforeEach } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'
import axios from 'axios'
import { scrapeGame } from '../../lib/similar/scrape'

vi.mock('axios')
const get = vi.mocked(axios.get)
const fx = (n: string) => readFileSync(join(__dirname, 'fixtures', n), 'utf8')
const res = (status: number, data = '', url = 'https://store.steampowered.com/app/3590/X/') => ({
  status,
  data,
  request: { res: { responseUrl: url } },
})

beforeEach(() => get.mockReset())

describe('scrapeGame', () => {
  it('parses a 200 page and sends url + age cookies', async () => {
    get.mockResolvedValue(res(200, fx('app-with-similar.html')) as never)
    const r = await scrapeGame('3590')
    expect(r.status).toBe('ok')
    if (r.status === 'ok') {
      expect(r.isGame).toBe(true)
      expect(r.related.length).toBeGreaterThan(0)
    }
    const [url, cfg] = get.mock.calls[0] as [string, any]
    expect(url).toContain('/app/3590/')
    expect(url).toContain('l=english')
    expect(url).toContain('cc=us')
    const cookie = cfg.headers.Cookie as string
    expect(cookie).toContain('birthtime=568022401')
    expect(cookie).toContain('lastagecheckage=1-0-1988')
    expect(cookie).toContain('mature_content=1')
    expect(cookie).toContain('wants_mature_content=1')
    expect(cfg.timeout).toBe(5000)
  })

  it.each([429, 403, 503])('retries on %i', async (s) => {
    get.mockResolvedValue(res(s) as never)
    expect(await scrapeGame('3590')).toEqual({ status: 'retry' })
  })

  it('retries on network error', async () => {
    get.mockImplementation(() => Promise.reject(new Error('boom')))
    expect(await scrapeGame('3590')).toEqual({ status: 'retry' })
  })

  it('treats 404 as delisted', async () => {
    get.mockResolvedValue(res(404) as never)
    expect(await scrapeGame('3590')).toEqual({ status: 'ok', isGame: false, related: [] })
  })

  it('treats redirect to store home as delisted', async () => {
    get.mockResolvedValue(res(200, '<html></html>', 'https://store.steampowered.com/') as never)
    expect(await scrapeGame('3590')).toEqual({ status: 'ok', isGame: false, related: [] })
  })

  it('rejects non-numeric ids without a request', async () => {
    expect(await scrapeGame('../x')).toEqual({ status: 'ok', isGame: false, related: [] })
    expect(get).not.toHaveBeenCalled()
  })
})
