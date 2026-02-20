import Phaser from 'phaser'
import { GraphicsGenerator } from '../utils/GraphicsGenerator'
import { fetchAllMarkets } from '../services/PredictionService'
import { checkDailyReset } from '../services/DailyResetService'
import type { FetchResult } from '../types'

export class PreloadScene extends Phaser.Scene {
  private loadingBar!: HTMLElement | null
  private loadingStatus!: HTMLElement | null
  private loadedData: FetchResult | null = null

  constructor() {
    super({ key: 'PreloadScene' })
  }

  preload(): void {
    this.loadingBar = document.getElementById('loading-bar')
    this.loadingStatus = document.getElementById('loading-status')

    this.setProgress(10, 'Generating game assets...')

    // Generate all graphics procedurally
    const gen = new GraphicsGenerator(this)
    gen.generateAll(0)

    this.setProgress(40, 'Connecting to Polymarket...')
  }

  async create(): Promise<void> {
    this.setProgress(50, 'Fetching prediction market data...')

    // Fetch all platforms in parallel
    let result: FetchResult = { markets: [], errors: [], loadedPlatforms: [] }
    try {
      result = await fetchAllMarkets(['polymarket', 'kalshi', 'opinion'])
      this.loadedData = result
    } catch (e) {
      console.error('Failed to fetch markets:', e)
    }

    // Update loading badges
    this.updatePlatformBadges(result)

    this.setProgress(80, `Loaded ${result.markets.length} markets from ${result.loadedPlatforms.length} platforms`)

    await new Promise(resolve => setTimeout(resolve, 500))

    this.setProgress(100, 'Ready!')

    // Fade out loading screen
    await new Promise(resolve => setTimeout(resolve, 300))
    const overlay = document.getElementById('loading-overlay')
    if (overlay) {
      overlay.classList.add('fade-out')
      setTimeout(() => overlay.classList.add('hidden'), 500)
    }

    // Store market data in registry for all scenes
    this.registry.set('marketData', this.loadedData)
    this.registry.set('loadedPlatforms', result.loadedPlatforms)

    // Check if it's a new day (daily reset)
    const isDailyReset = checkDailyReset()
    this.registry.set('isDailyReset', isDailyReset)

    // Go to menu
    this.scene.start('MenuScene')
  }

  private setProgress(pct: number, text: string): void {
    if (this.loadingBar) this.loadingBar.style.width = `${pct}%`
    if (this.loadingStatus) this.loadingStatus.textContent = text
  }

  private updatePlatformBadges(result: FetchResult): void {
    const badges: Record<string, string> = {
      polymarket: 'badge-polymarket',
      kalshi: 'badge-kalshi',
      opinion: 'badge-opinion',
    }

    for (const platform of Object.keys(badges)) {
      const el = document.getElementById(badges[platform])
      if (!el) continue
      if (result.loadedPlatforms.includes(platform as any)) {
        el.classList.add('active')
      } else {
        el.classList.add('error')
      }
    }
  }
}
