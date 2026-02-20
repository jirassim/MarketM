import type { UnifiedMarket, OpinionTopic } from '../types'
import { API_TIMEOUT, CACHE_TTL } from '../config'

// Opinion.trade - BSC-based prediction market
const BASE_URL = '/api/opinion'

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

function normalizeTopic(topic: OpinionTopic): UnifiedMarket | null {
  if (!topic) return null

  // yesBuyPrice / yesMarketPrice are 0-1 scale on Opinion.trade BSC API
  let probability = 0.5
  const rawPrice = topic.yesBuyPrice ?? topic.yesMarketPrice ?? topic.last_yes_price
  if (rawPrice !== undefined && rawPrice !== null) {
    const raw = Number(rawPrice)
    probability = raw > 1 ? raw / 100 : raw
    probability = Math.max(0.01, Math.min(0.99, probability))
  }

  const outcomes = [
    { label: 'Yes', price: probability },
    { label: 'No', price: 1 - probability },
  ]

  const title = topic.title || 'Unknown Market'
  const shortTitle = (topic.titleShort || title).substring(0, 40)

  const topicId = topic.topicId ?? topic.id ?? Math.random()

  return {
    id: `opinion-${topicId}`,
    platform: 'opinion',
    title,
    shortTitle,
    outcomes,
    volume: topic.volume || topic.totalPrice || 0,
    volume24h: topic.volume24h,
    probability,
    url: topicId ? `https://opinion.trade/topic/${topicId}` : `https://opinion.trade`,
  }
}

export async function fetchOpinionMarkets(limit = 20): Promise<UnifiedMarket[]> {
  // Use cache if fresh
  if (cache && Date.now() - cache.timestamp < CACHE_TTL) {
    return cache.data.slice(0, limit)
  }

  // sortBy=5 = sort by volume, status=2 = active markets, chainId=56 = BSC
  const res = await withTimeout(
    fetch(`${BASE_URL}/topic?sortBy=5&chainId=56&limit=${limit}&page=1&status=2`),
    API_TIMEOUT
  )

  if (!res.ok) throw new Error(`Opinion.trade API error: ${res.status}`)
  const data = await res.json()

  // Handle different response shapes
  // Actual shape: { errno: 0, result: { list: [...] } }
  const topics: OpinionTopic[] = Array.isArray(data)
    ? data
    : data.result?.list || data.result?.rows || data.data || data.topics || data.list || data.rows || []

  const markets = topics
    .map(normalizeTopic)
    .filter((m): m is UnifiedMarket => m !== null)
    .slice(0, limit)

  cache = { data: markets, timestamp: Date.now() }
  return markets
}
