import { createClient } from '@supabase/supabase-js'
import type { LeaderboardEntry } from '../types'
import { SUPABASE_URL, SUPABASE_ANON_KEY } from '../config'

type LeaderboardRow = LeaderboardEntry & {
  id: string
  created_at: string
}

type Database = {
  public: {
    Tables: {
      leaderboard: {
        Row: LeaderboardRow
        Insert: Omit<LeaderboardRow, 'id' | 'created_at'> & {
          id?: string
          created_at?: string
        }
        Update: Partial<LeaderboardRow>
        Relationships: []
      }
    }
    Views: {}
    Functions: {}
    Enums: {}
    CompositeTypes: {}
  }
}

type SupabaseAppClient = {
  from: (table: 'leaderboard') => {
    insert: (values: Database['public']['Tables']['leaderboard']['Insert'][]) => Promise<{ error: unknown }>
    select: (columns: string) => {
      eq: (column: string, value: string) => {
        order: (column: string, options: { ascending: boolean }) => {
          limit: (count: number) => Promise<{ data: LeaderboardRow[] | null; error: unknown }>
        }
      }
      order: (column: string, options: { ascending: boolean }) => {
        limit: (count: number) => Promise<{ data: LeaderboardRow[] | null; error: unknown }>
      }
    }
  }
}

let supabase: SupabaseAppClient | null = null
const createSupabaseClient = createClient as unknown as (url: string, key: string) => SupabaseAppClient

function getClient() {
  if (!supabase && SUPABASE_URL && SUPABASE_ANON_KEY) {
    supabase = createSupabaseClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  }
  return supabase
}

export async function submitScore(entry: LeaderboardEntry): Promise<boolean> {
  const client = getClient()
  if (!client) return false

  const row: Database['public']['Tables']['leaderboard']['Insert'] = {
    username: entry.username,
    score: entry.score,
    insight_score: entry.insight_score,
    platform: entry.platform,
    platform_coins: entry.platform_coins,
  }
  if (entry.wallet_address) row.wallet_address = entry.wallet_address

  const { error } = await client.from('leaderboard').insert([row])
  return !error
}

export async function fetchPlayerHistory(walletAddress: string, limit = 10): Promise<LeaderboardEntry[]> {
  const client = getClient()
  if (!client) return []

  const { data, error } = await client
    .from('leaderboard')
    .select('*')
    .eq('wallet_address', walletAddress)
    .order('score', { ascending: false })
    .limit(limit)

  if (error || !data) return []
  return data as LeaderboardEntry[]
}

export async function fetchLeaderboard(limit = 10): Promise<LeaderboardEntry[]> {
  const client = getClient()
  if (!client) return getMockLeaderboard()

  const { data, error } = await client
    .from('leaderboard')
    .select('*')
    .order('score', { ascending: false })
    .limit(limit)

  if (error || !data) return getMockLeaderboard()
  return data as LeaderboardEntry[]
}

function getMockLeaderboard(): LeaderboardEntry[] {
  return [
    { username: 'PREDICTION_KING', score: 98500, insight_score: 1200, platform: 'polymarket', platform_coins: { polymarket: 45, kalshi: 23, opinion: 12 } },
    { username: 'MARKET_WIZARD', score: 87300, insight_score: 980, platform: 'kalshi', platform_coins: { polymarket: 30, kalshi: 40, opinion: 18 } },
    { username: 'INSIGHT_RUNNER', score: 76100, insight_score: 870, platform: 'opinion', platform_coins: { polymarket: 20, kalshi: 15, opinion: 50 } },
    { username: 'POLY_MASTER', score: 65000, insight_score: 750, platform: 'polymarket', platform_coins: { polymarket: 60, kalshi: 10, opinion: 5 } },
    { username: 'DATA_HUNTER', score: 54200, insight_score: 620, platform: 'kalshi', platform_coins: { polymarket: 25, kalshi: 35, opinion: 20 } },
  ]
}

// Create leaderboard table SQL (run once in Supabase dashboard):
// CREATE TABLE leaderboard (
//   id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
//   username text NOT NULL,
//   wallet_address text,
//   score integer NOT NULL,
//   insight_score integer DEFAULT 0,
//   platform text NOT NULL,
//   platform_coins jsonb DEFAULT '{}',
//   created_at timestamptz DEFAULT now()
// );
// ALTER TABLE leaderboard ADD COLUMN IF NOT EXISTS wallet_address text;
// CREATE INDEX ON leaderboard(score DESC);
// CREATE INDEX ON leaderboard(wallet_address);
// ALTER TABLE leaderboard ENABLE ROW LEVEL SECURITY;
// CREATE POLICY "Allow all reads" ON leaderboard FOR SELECT USING (true);
// CREATE POLICY "Allow all inserts" ON leaderboard FOR INSERT WITH CHECK (true);
