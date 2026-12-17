import { describe, it, expect, vi } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'
import axios from 'axios'
import { scrapeGame } from '../../lib/similar/scrape'
import { SCRAPE_TIMEOUT_MS } from '../../lib/similar/constants'

vi.mock('axios')
const get = vi.mocked(axios.get)
const fx = (n: string) => readFileSync(join(__dirname, 'fixtures', n), 'utf8')
const res = (status: number, data = '', url = 'https://store.steampowered.com/app/3590/X/') => ({
  status,
  data,
  request: { res: { responseUrl: url } },
})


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
    expect(cfg.timeout).toBe(SCRAPE_TIMEOUT_MS)
  })


  it('retries on network error', async () => {
    get.mockImplementation(async () => { throw new Error('boom') })
    expect(await scrapeGame('3590')).toEqual({ status: 'retry', reason: 'error' })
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
    get.mockClear()
    expect(await scrapeGame('../x')).toEqual({ status: 'ok', isGame: false, related: [] })
    expect(get).not.toHaveBeenCalled()
  })

  it.each([429, 403])('throttled on %i', async (s) => {
    get.mockResolvedValue(res(s) as never)
    expect(await scrapeGame('3590')).toEqual({ status: 'retry', reason: 'throttled' })
  })

  it('5xx is an error retry', async () => {
    get.mockResolvedValue(res(503) as never)
    expect(await scrapeGame('3590')).toEqual({ status: 'retry', reason: 'error' })
  })

  it('agecheck final URL is an error retry, not delisted', async () => {
    get.mockResolvedValue(res(200, '<html></html>', 'https://store.steampowered.com/agecheck/app/3590/') as never)
    expect(await scrapeGame('3590')).toEqual({ status: 'retry', reason: 'error' })
  })

  it('200 page without breadcrumbs is an error retry', async () => {
    get.mockResolvedValue(res(200, '<html><body>hi</body></html>') as never)
    expect(await scrapeGame('3590')).toEqual({ status: 'retry', reason: 'error' })
  })
})
