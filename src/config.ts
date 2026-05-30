import type { WorldConfig } from './types'

export const GAME_WIDTH = 960
export const GAME_HEIGHT = 540
export const TILE_SIZE = 32
export const PLAYER_SPEED = 260
export const PLAYER_JUMP = -560
export const GRAVITY = 800

export const WORLD_CONFIGS: WorldConfig[] = [
  {
    platform: 'polymarket',
    name: 'POLYMARKET KINGDOM',
    bgColorTop: 0x001f5b,
    bgColorBottom: 0x003994,
    groundColor: 0x1a5276,
    accentColor: 0x3498db,
    enemyTint: 0x2196F3,
    musicKey: 'bgm_poly',
  },
  {
    platform: 'kalshi',
    name: 'KALSHI CASTLE',
    bgColorTop: 0x5b0000,
    bgColorBottom: 0x940000,
    groundColor: 0x7b241c,
    accentColor: 0xe74c3c,
    enemyTint: 0xF44336,
    musicKey: 'bgm_kalshi',
  },
  {
    platform: 'opinion',
    name: 'OPINION GALAXY',
    bgColorTop: 0x1a0066,
    bgColorBottom: 0x6600cc,
    groundColor: 0x4a235a,
    accentColor: 0x9b59b6,
    enemyTint: 0xAA00FF,
    musicKey: 'bgm_opinion',
  },
]

export const PLATFORM_COLORS: Record<string, number> = {
  polymarket: 0x3498db,
  kalshi: 0xe74c3c,
  opinion: 0x9b59b6,
}

export const PLATFORM_TEXT_COLORS: Record<string, string> = {
  polymarket: '#3498db',
  kalshi: '#e74c3c',
  opinion: '#9b59b6',
}

export const SCORE_PER_COIN = 100
export const SCORE_PER_DISTANCE = 1
export const SCORE_MULTIPLIER_MULTI_PLATFORM = 1.5
export const MAX_LIVES = 5
export const LEVELS_PER_WORLD = 3
export const COIN_SPAWN_INTERVAL = 2000 // ms
export const ENEMY_SPAWN_INTERVAL = 3000 // ms
export const TICKER_REFRESH_INTERVAL = 30000 // 30s

export const API_TIMEOUT = 10000 // 10s timeout
export const CACHE_TTL = 30000 // 30s cache

export const POLYMARKET_API_ENDPOINTS = {
  gamma: 'https://gamma-api.polymarket.com',
  data: 'https://data-api.polymarket.com',
  clob: 'https://clob.polymarket.com',
} as const

export const POLYMARKET_PROXY_ENDPOINTS = {
  gamma: '/api/polymarket/gamma',
  data: '/api/polymarket/data',
  clob: '/api/polymarket/clob',
} as const

export const POLYMARKET_COLLATERAL_CURRENCY = 'pUSD'

export const REAL_TRADING_ENABLED = false

export const POLYMARKET_TRADING_CONFIG = {
  enabled: REAL_TRADING_ENABLED,
  mode: 'disabled-read-only-viewer',
  collateralCurrency: POLYMARKET_COLLATERAL_CURRENCY,
  clobEndpoint: POLYMARKET_API_ENDPOINTS.clob,
} as const

export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || ''
export const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || ''
