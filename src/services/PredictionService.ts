import type { Platform, UnifiedMarket, FetchResult, PredictionTrend } from '../types'
import { fetchPolymarketMarkets } from './PolymarketService'
import { fetchKalshiMarkets } from './KalshiService'
import { fetchOpinionMarkets } from './OpinionService'

// Singleton market cache per platform
const marketCache: Partial<Record<Platform, UnifiedMarket[]>> = {}
let lastFetchTime: Partial<Record<Platform, number>> = {}
const CACHE_MS = 30_000

type UpdateCallback = (markets: UnifiedMarket[]) => void
const subscribers: UpdateCallback[] = []

async function fetchPlatform(platform: Platform): Promise<UnifiedMarket[]> {
  const now = Date.now()
  if (marketCache[platform] && (now - (lastFetchTime[platform] || 0)) < CACHE_MS) {
    return marketCache[platform]!
  }

  switch (platform) {
    case 'polymarket': return fetchPolymarketMarkets(20)
    case 'kalshi': return fetchKalshiMarkets(20)
    case 'opinion': return fetchOpinionMarkets(20)
    default: return []
  }
}

/** Fetch all 3 platforms in parallel. Partial results returned on error. */
export async function fetchAllMarkets(
  platforms: Platform[] = ['polymarket', 'kalshi', 'opinion']
): Promise<FetchResult> {
  const errors: FetchResult['errors'] = []
  const allMarkets: UnifiedMarket[] = []
  const loadedPlatforms: Platform[] = []

  const results = await Promise.allSettled(
    platforms.map(p => fetchPlatform(p).then(m => ({ platform: p, markets: m })))
  )

  for (const result of results) {
    if (result.status === 'fulfilled') {
      const { platform, markets } = result.value
      marketCache[platform] = markets
      lastFetchTime[platform] = Date.now()
      allMarkets.push(...markets)
      loadedPlatforms.push(platform)
    } else {
      const errMsg = result.reason instanceof Error ? result.reason.message : String(result.reason)
      // Determine which platform failed from error context
      const failedPlatform = platforms.find(p => !marketCache[p]) || platforms[0]
      errors.push({ platform: failedPlatform, error: errMsg })
    }
  }

  // Notify subscribers
  if (allMarkets.length > 0) {
    subscribers.forEach(cb => cb(allMarkets))
  }

  return { markets: allMarkets, errors, loadedPlatforms }
}

/** Get a random market from a specific platform or any platform */
export async function getRandomMarket(platform?: Platform): Promise<UnifiedMarket | null> {
  const targetPlatforms: Platform[] = platform ? [platform] : ['polymarket', 'kalshi', 'opinion']

  // Try cached first
  for (const p of targetPlatforms) {
    if (marketCache[p] && marketCache[p]!.length > 0) {
      const arr = marketCache[p]!
      return arr[Math.floor(Math.random() * arr.length)]
    }
  }

  // Fetch fresh
  const result = await fetchAllMarkets(targetPlatforms)
  if (result.markets.length === 0) return null
  return result.markets[Math.floor(Math.random() * result.markets.length)]
}

/** Get top N markets sorted by volume */
export function getTopMarkets(n = 3, platform?: Platform): UnifiedMarket[] {
  const all: UnifiedMarket[] = []
  const platforms: Platform[] = platform ? [platform] : ['polymarket', 'kalshi', 'opinion']
  for (const p of platforms) {
    if (marketCache[p]) all.push(...marketCache[p]!)
  }
  return all.sort((a, b) => (b.volume24h || b.volume) - (a.volume24h || a.volume)).slice(0, n)
}

/** Get all cached markets */
export function getCachedMarkets(platform?: Platform): UnifiedMarket[] {
  if (platform) return marketCache[platform] || []
  const all: UnifiedMarket[] = []
  for (const p of ['polymarket', 'kalshi', 'opinion'] as Platform[]) {
    if (marketCache[p]) all.push(...marketCache[p]!)
  }
  return all
}

/** Get aggregate market trend */
export function getAggregatedTrend(): PredictionTrend {
  const all = getCachedMarkets()
  if (all.length === 0) {
    return { sentiment: 'stable', avgProbability: 0.5, totalVolume: 0 }
  }

  const avgProb = all.reduce((sum, m) => sum + m.probability, 0) / all.length
  const totalVolume = all.reduce((sum, m) => sum + (m.volume24h || m.volume), 0)
  const topMarket = all.sort((a, b) => (b.volume24h || b.volume) - (a.volume24h || a.volume))[0]

  let sentiment: PredictionTrend['sentiment'] = 'stable'
  if (avgProb > 0.65) sentiment = 'bullish'
  else if (avgProb < 0.35) sentiment = 'bearish'
  else if (Math.abs(avgProb - 0.5) < 0.1) sentiment = 'volatile'

  return { sentiment, avgProbability: avgProb, totalVolume, topMarket }
}

/** Subscribe to live market updates */
export function subscribeLiveUpdates(callback: UpdateCallback): () => void {
  subscribers.push(callback)
  // Start polling
  const interval = setInterval(async () => {
    await fetchAllMarkets()
  }, 30_000)

  return () => {
    const idx = subscribers.indexOf(callback)
    if (idx >= 0) subscribers.splice(idx, 1)
    clearInterval(interval)
  }
}

/** Pre-warm cache for specific platform */
export async function prewarm(platform: Platform): Promise<void> {
  if (!marketCache[platform]) {
    await fetchPlatform(platform).then(m => {
      marketCache[platform] = m
      lastFetchTime[platform] = Date.now()
    }).catch(() => {})
  }
}
