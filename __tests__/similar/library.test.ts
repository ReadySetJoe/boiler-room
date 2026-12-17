import { describe, it, expect, vi } from 'vitest'
import axios from 'axios'
import { fetchOwnedGames } from '../../lib/similar/library'
import { LIBRARY_TIMEOUT_MS } from '../../lib/similar/constants'

vi.mock('axios')

describe('fetchOwnedGames', () => {
  it('uses https, encodes params and sets a timeout', async () => {
    vi.mocked(axios.get).mockReset()
    vi.mocked(axios.get).mockResolvedValue({ data: { response: { games: [] } } } as never)
    process.env.STEAM_API_KEY = 'k&ey=1'
    await fetchOwnedGames('12 3&x')
    const [url, cfg] = vi.mocked(axios.get).mock.calls[0] as [string, any]
    expect(url.startsWith('https://api.steampowered.com/')).toBe(true)
    const q = new URL(url).searchParams
    expect(q.get('steamid')).toBe('12 3&x')
    expect(q.get('key')).toBe('k&ey=1')
    expect(url).not.toContain('12 3&x')
    expect(cfg.timeout).toBe(LIBRARY_TIMEOUT_MS)
  })
})
