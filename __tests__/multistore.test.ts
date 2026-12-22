import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('axios', () => ({ default: { get: vi.fn() } }));

import axios from 'axios';
import { searchMultiStore, getGamePrices } from '../graphql/resolvers/multistore';

const get = vi.mocked(axios.get);
const search = (q: string) => (searchMultiStore as any)({}, { q }, {}, {});
const prices = (gameId: string) => (getGamePrices as any)({}, { gameId }, {}, {});

beforeEach(() => {
  get.mockReset();
});

// The resolver logs failures; keep test output quiet.
console.error = () => {};

describe('multi-store search', () => {
  it('sends a User-Agent header (CheapShark rejects requests without one)', async () => {
    get.mockResolvedValue({ data: [] });
    await search('portal');
    const config = get.mock.calls[0][1] as any;
    expect(config.headers['User-Agent']).toMatch(/\S+/);
    expect(config.params).toMatchObject({ title: 'portal' });
  });

  it('skips the request for short queries', async () => {
    expect(await search('a')).toEqual([]);
    expect(get).not.toHaveBeenCalled();
  });

  it('maps results', async () => {
    get.mockResolvedValue({
      data: [{ gameID: '1', external: 'Portal', thumb: 't', cheapest: '1.99' }],
    });
    const [game] = await search('portal');
    expect(game).toMatchObject({ gameId: '1', title: 'Portal', cheapestPrice: '$1.99' });
  });

  it('throws instead of returning an empty list when the API fails', async () => {
    get.mockRejectedValue(new Error('boom'));
    const err = await search('portal').then(() => null, (e: Error) => e);
    expect(err?.message).toMatch(/unavailable/i);
  });

  it('treats an error-object response as a failure', async () => {
    get.mockResolvedValue({ data: { error: 'Missing User-Agent' } });
    await expect(search('portal')).rejects.toThrow(/unavailable/i);
  });
});

describe('game prices', () => {
  it('filters to known stores and sorts by price', async () => {
    get.mockResolvedValue({
      data: {
        info: { title: 'Portal', thumb: 't' },
        cheapestPriceEver: { price: '0.99', date: 1700000000 },
        deals: [
          { storeID: '1', dealID: 'a', price: '9.99', retailPrice: '9.99', savings: '0' },
          { storeID: '7', dealID: 'b', price: '1.99', retailPrice: '9.99', savings: '80' },
          { storeID: '999', dealID: 'c', price: '0.01', retailPrice: '9.99', savings: '99' },
        ],
      },
    });
    const result = await prices('1');
    expect(result.stores.map((s: any) => s.storeName)).toEqual(['GOG', 'Steam']);
    expect(result.cheapestPrice).toBe('$1.99');
  });
});
