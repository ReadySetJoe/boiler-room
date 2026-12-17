import { describe, it, expect } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'
import { parseStorePage } from '../../lib/similar/parse'

// Note: fixtures/app-no-similar.html is hand-edited from Plants vs. Zombies GOTY (3590):
// the "More like this" carousel was removed and rgApps emptied.
const fx = (n: string) => readFileSync(join(__dirname, 'fixtures', n), 'utf8')

describe('parseStorePage', () => {
  it('parses a game page with a "More like this" section', () => {
    const r = parseStorePage(fx('app-with-similar.html'))
    expect(r.isGame).toBe(true)
    expect(r.related.length).toBeGreaterThanOrEqual(1)
    for (const g of r.related) {
      expect(g.steamId).toMatch(/^\d+$/)
      expect(g.name.length).toBeGreaterThan(0)
      expect(g.image).toMatch(/^https?:\/\//)
    }
    expect(r.related[0]).toMatchObject({ steamId: '250900', name: 'The Binding of Isaac: Rebirth' })
    expect(new Set(r.related.map((g) => g.steamId)).size).toBe(r.related.length)
  })

  it('returns no related for a game page without the section', () => {
    expect(parseStorePage(fx('app-no-similar.html'))).toEqual({ isGame: true, hasBreadcrumbs: true, related: [] })
  })

  it('treats DLC as not a game', () => {
    expect(parseStorePage(fx('app-dlc.html')).isGame).toBe(false)
  })

  it('treats a first crumb with text "All Games" as a game even with an unfamiliar href', () => {
    const html = '<div class="breadcrumbs"><a href="https://example.com/games">  All Games </a></div>'
    expect(parseStorePage(html)).toEqual({ isGame: true, hasBreadcrumbs: true, related: [] })
  })

  it('does not throw on garbage', () => {
    expect(parseStorePage('<html></html>')).toEqual({ isGame: false, hasBreadcrumbs: false, related: [] })
    expect(parseStorePage('')).toEqual({ isGame: false, hasBreadcrumbs: false, related: [] })
    expect(parseStorePage(undefined as unknown as string)).toEqual({ isGame: false, hasBreadcrumbs: false, related: [] })
  })

  it('does not throw on a carousel with malformed props', () => {
    const html = '<ul class="breadcrumbs"><a href="x?term=&snr=1">All Games</a></ul><div data-featuretarget="storeitems-carousel" data-props="{bad"></div>'
    expect(parseStorePage(html)).toEqual({ isGame: true, hasBreadcrumbs: true, related: [] })
  })

  it('reports hasBreadcrumbs true for a non-game page with breadcrumbs', () => {
    const html = '<div class="breadcrumbs"><a href="x?category1=994&term=">Software</a></div>'
    expect(parseStorePage(html)).toMatchObject({ isGame: false, hasBreadcrumbs: true })
  })
})
