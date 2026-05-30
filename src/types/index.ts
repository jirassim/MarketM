export type Platform = 'polymarket' | 'kalshi' | 'opinion'

export interface MarketOutcome {
  label: string
  price: number // 0-1 probability
}

export interface UnifiedMarket {
  id: string
  platform: Platform
  title: string
  shortTitle: string
  outcomes: MarketOutcome[]
  volume: number
  volume24h?: number
  liquidity?: number
  collateralCurrency?: 'pUSD' | 'USD'
  category?: string
  endDate?: string
  url: string
  probability: number // Primary YES probability 0-1
  trending?: boolean
}

export interface PredictionTrend {
  sentiment: 'bullish' | 'bearish' | 'volatile' | 'stable'
  avgProbability: number
  totalVolume: number
  topMarket?: UnifiedMarket
}

export interface FetchResult {
  markets: UnifiedMarket[]
  errors: { platform: Platform; error: string }[]
  loadedPlatforms: Platform[]
}

export interface CoinData {
  market: UnifiedMarket
  probability: number
  displayText: string
  platformColor: number
}

export interface EnemyData {
  type: 'goomba' | 'koopa' | 'spike'
  speed: number
  probability: number // Used to determine behavior
  market?: UnifiedMarket
}

export interface PowerUpData {
  type: 'mushroom' | 'flower' | 'star'
  platform?: Platform
  marketData?: UnifiedMarket
}

export interface GameState {
  score: number
  insightScore: number
  coins: number
  platformCoins: Record<Platform, number>
  lives: number
  world: number
  level: number
  collectedMarkets: UnifiedMarket[]
  currentPlatform: Platform
}

export interface LeaderboardEntry {
  id?: string
  username: string
  wallet_address?: string
  score: number
  insight_score: number
  platform: Platform
  created_at?: string
  platform_coins: Record<Platform, number>
}

export interface WorldConfig {
  platform: Platform
  name: string
  bgColorTop: number
  bgColorBottom: number
  groundColor: number
  accentColor: number
  enemyTint: number
  musicKey: string
}

// Raw API types
export interface PolymarketEvent {
  id: string
  title: string
  slug: string
  volume: number
  volume24hr: number
  markets: Array<{
    id: string
    question: string
    outcomes: string // JSON string
    outcomePrices: string // JSON string
    volume: number
    liquidity: number
    endDate: string
    clobTokenIds?: string
    conditionId?: string
  }>
}

export interface KalshiEvent {
  event_ticker: string
  title: string
  category: string
  markets: Array<{
    ticker: string
    title: string
    yes_bid: number
    yes_ask: number
    last_price: number
    volume: number
    open_interest: number
    close_time: string
  }>
}

export interface OpinionTopic {
  topicId?: number
  id?: string | number
  title: string
  titleShort?: string
  yesBuyPrice?: number
  yesMarketPrice?: number
  yesSellPrice?: number
  noBuyPrice?: number
  noMarketPrice?: number
  volume?: number
  volume24h?: number
  volume7d?: number
  totalPrice?: number
  status?: number
  cutoffTime?: number
  labelName?: string
  // legacy/fallback fields
  last_yes_price?: number
  liquidity?: number
  category?: string
  end_time?: string
}
