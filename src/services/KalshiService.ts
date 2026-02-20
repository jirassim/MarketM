import type { UnifiedMarket, KalshiEvent } from '../types'
import { API_TIMEOUT, CACHE_TTL } from '../config'

const BASE_URL = '/api/kalshi/trade-api/v2'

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

function normalizeKalshiEvent(event: KalshiEvent): UnifiedMarket | null {
  if (!event.markets || event.markets.length === 0) return null
  const market = event.markets[0]

  // Kalshi prices are in cents (0-100)
  const yesPrice = (market.yes_bid + market.yes_ask) / 2 / 100
  const probability = isNaN(yesPrice) ? 0.5 : Math.max(0.01, Math.min(0.99, yesPrice))

  const outcomes = [
    { label: 'Yes', price: probability },
    { label: 'No', price: 1 - probability },
  ]

  const title = event.title || market.title || 'Unknown Market'
  const shortTitle = title.length > 40 ? title.substring(0, 37) + '...' : title

  return {
    id: `kalshi-${event.event_ticker}`,
    platform: 'kalshi',
    title,
    shortTitle,
    outcomes,
    volume: (market.volume || 0) / 100, // Cents to dollars
    probability,
    category: event.category,
    url: `https://kalshi.com/markets/${event.event_ticker}`,
  }
}

export async function fetchKalshiMarkets(limit = 20): Promise<UnifiedMarket[]> {
  // Use cache if fresh
  if (cache && Date.now() - cache.timestamp < CACHE_TTL) {
    return cache.data.slice(0, limit)
  }

  const res = await withTimeout(
    fetch(`${BASE_URL}/events?status=open&limit=${Math.min(limit * 2, 100)}&with_nested_markets=true`),
    API_TIMEOUT
  )

  if (!res.ok) throw new Error(`Kalshi API error: ${res.status}`)
  const data = await res.json()
  const events: KalshiEvent[] = data.events || []

  const markets = events
    .map(normalizeKalshiEvent)
    .filter((m): m is UnifiedMarket => m !== null && m.volume > 0)
    .sort((a, b) => b.volume - a.volume)
    .slice(0, limit)

  cache = { data: markets, timestamp: Date.now() }
  return markets
}
