import type { UnifiedMarket, PolymarketEvent } from '../types'
import {
  API_TIMEOUT,
  CACHE_TTL,
  POLYMARKET_COLLATERAL_CURRENCY,
  POLYMARKET_PROXY_ENDPOINTS,
} from '../config'

const BASE_URL = POLYMARKET_PROXY_ENDPOINTS.gamma

interface Cache {
  data: UnifiedMarket[]
  timestamp: number
}
let cache: Cache | null = null

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error('Timeout')), ms)
    )
  ])
}

export function normalizePolymarketEvent(event: PolymarketEvent): UnifiedMarket | null {
  if (!event.markets || event.markets.length === 0) return null
  const market = event.markets[0]

  let outcomes: { label: string; price: number }[] = []
  try {
    const labels = JSON.parse(market.outcomes || '["Yes","No"]')
    const prices = JSON.parse(market.outcomePrices || '[0.5,0.5]')
    outcomes = labels.map((label: string, i: number) => ({
      label,
      price: Number.parseFloat(String(prices[i] ?? '0')),
    }))
  } catch {
    outcomes = [{ label: 'Yes', price: 0.5 }, { label: 'No', price: 0.5 }]
  }

  const yesOutcome = outcomes.find(o => o.label.toLowerCase() === 'yes') || outcomes[0]
  const probability = yesOutcome?.price ?? 0.5

  const title = event.title || market.question || 'Unknown Market'
  const shortTitle = title.length > 40 ? title.substring(0, 37) + '...' : title

  return {
    id: `poly-${event.id}`,
    platform: 'polymarket',
    title,
    shortTitle,
    outcomes,
    volume: event.volume || 0,
    volume24h: event.volume24hr || 0,
    probability,
    collateralCurrency: POLYMARKET_COLLATERAL_CURRENCY,
    url: `https://polymarket.com/event/${event.slug || event.id}`,
  }
}

export function resetPolymarketCacheForTests(): void {
  cache = null
}

export async function fetchPolymarketMarkets(limit = 20): Promise<UnifiedMarket[]> {
  // Use cache if fresh
  if (cache && Date.now() - cache.timestamp < CACHE_TTL) {
    return cache.data.slice(0, limit)
  }

  const res = await withTimeout(
    fetch(`${BASE_URL}/events?active=true&closed=false&limit=${limit}&order=volume24hr&ascending=false`),
    API_TIMEOUT
  )

  if (!res.ok) throw new Error(`Polymarket API error: ${res.status}`)
  const events: PolymarketEvent[] = await res.json()

  const markets = events
    .map(normalizePolymarketEvent)
    .filter((m): m is UnifiedMarket => m !== null)
    .slice(0, limit)

  cache = { data: markets, timestamp: Date.now() }
  return markets
}
