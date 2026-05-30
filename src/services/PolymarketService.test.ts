import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  fetchPolymarketMarkets,
  normalizePolymarketEvent,
  resetPolymarketCacheForTests,
} from './PolymarketService'
import { POLYMARKET_COLLATERAL_CURRENCY, POLYMARKET_PROXY_ENDPOINTS, REAL_TRADING_ENABLED } from '../config'
import type { PolymarketEvent } from '../types'

const sampleEvent: PolymarketEvent = {
  id: 'evt-1',
  title: 'Will MarketM ship v2?',
  slug: 'marketm-v2',
  volume: 1250,
  volume24hr: 240,
  markets: [
    {
      id: 'mkt-1',
      question: 'Will MarketM ship v2?',
      outcomes: '["Yes","No"]',
      outcomePrices: '["0.67","0.33"]',
      volume: 1250,
      liquidity: 500,
      endDate: '2026-06-30T00:00:00Z',
      clobTokenIds: '["yes-token","no-token"]',
      conditionId: 'condition-1',
    },
  ],
}

afterEach(() => {
  vi.restoreAllMocks()
  resetPolymarketCacheForTests()
})

describe('PolymarketService', () => {
  it('normalizes Gamma events with pUSD collateral metadata', () => {
    const market = normalizePolymarketEvent(sampleEvent)

    expect(market).toMatchObject({
      id: 'poly-evt-1',
      platform: 'polymarket',
      title: 'Will MarketM ship v2?',
      probability: 0.67,
      collateralCurrency: 'pUSD',
      url: 'https://polymarket.com/event/marketm-v2',
    })
  })

  it('fetches through the Gamma proxy and keeps real trading disabled', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => [sampleEvent],
    } as Response)

    const markets = await fetchPolymarketMarkets(1)

    expect(fetchMock).toHaveBeenCalledWith(
      `${POLYMARKET_PROXY_ENDPOINTS.gamma}/events?active=true&closed=false&limit=1&order=volume24hr&ascending=false`,
    )
    expect(markets).toHaveLength(1)
    expect(markets[0].collateralCurrency).toBe(POLYMARKET_COLLATERAL_CURRENCY)
    expect(REAL_TRADING_ENABLED).toBe(false)
  })
})
