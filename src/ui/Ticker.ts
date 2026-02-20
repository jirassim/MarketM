import Phaser from 'phaser'
import type { UnifiedMarket } from '../types'
import { PLATFORM_TEXT_COLORS, GAME_WIDTH, GAME_HEIGHT, TICKER_REFRESH_INTERVAL } from '../config'
import { getTopMarkets, fetchAllMarkets } from '../services/PredictionService'

export class Ticker {
  private scene: Phaser.Scene
  private container: Phaser.GameObjects.Container
  private tickerText!: Phaser.GameObjects.Text
  private tickerBg!: Phaser.GameObjects.Graphics
  private markets: UnifiedMarket[] = []
  private scrollX = GAME_WIDTH
  private scrollSpeed = 80 // px per second
  private refreshTimer: Phaser.Time.TimerEvent | null = null
  private isVisible = true

  constructor(scene: Phaser.Scene) {
    this.scene = scene
    this.container = scene.add.container(0, 0).setScrollFactor(0).setDepth(50)
    this.create()
    this.startAutoRefresh()
  }

  private create(): void {
    const y = GAME_HEIGHT - 28

    // Ticker bar background
    this.tickerBg = this.scene.add.graphics()
    this.tickerBg.fillStyle(0x000000, 0.85)
    this.tickerBg.fillRect(0, y, GAME_WIDTH, 28)
    this.tickerBg.lineStyle(1, 0xFFD700, 0.4)
    this.tickerBg.lineBetween(0, y, GAME_WIDTH, y)

    // LIVE label
    const liveLabel = this.scene.add.text(4, y + 6, '● LIVE', {
      fontSize: '8px', fontFamily: "'Press Start 2P', monospace", color: '#ff4444',
    }).setScrollFactor(0).setDepth(51)

    // Ticker text (will be updated)
    this.tickerText = this.scene.add.text(this.scrollX, y + 8, '', {
      fontSize: '8px', fontFamily: "'Press Start 2P', monospace", color: '#FFD700',
    }).setScrollFactor(0).setDepth(51)

    // Mask to clip ticker within bounds
    const mask = this.scene.add.graphics()
    mask.fillRect(60, y, GAME_WIDTH - 60, 28)
    this.tickerText.setMask(mask.createGeometryMask())

    this.container.add([this.tickerBg, liveLabel, this.tickerText])
  }

  setMarkets(markets: UnifiedMarket[]): void {
    this.markets = markets.slice(0, 15)
    this.buildTickerString()
  }

  private buildTickerString(): void {
    if (this.markets.length === 0) {
      this.tickerText.setText('Loading market data...')
      return
    }

    const parts = this.markets.map(m => {
      const prob = Math.round(m.probability * 100)
      const vol = m.volume24h || m.volume
      const volStr = vol >= 1_000_000
        ? `$${(vol / 1_000_000).toFixed(1)}M`
        : vol >= 1000
        ? `$${(vol / 1000).toFixed(0)}K`
        : `$${Math.floor(vol)}`
      return `[${m.platform.substring(0, 4).toUpperCase()}] ${m.shortTitle} YES:${prob}% VOL:${volStr}`
    })

    // Reset scroll position
    this.scrollX = GAME_WIDTH
    this.tickerText.setText(parts.join('  ◆  '))
  }

  update(delta: number): void {
    if (!this.isVisible) return

    // Scroll ticker left
    this.scrollX -= (this.scrollSpeed * delta) / 1000
    this.tickerText.setX(this.scrollX + 65)

    // Reset when fully scrolled off
    if (this.scrollX + this.tickerText.width < -100) {
      this.scrollX = GAME_WIDTH
    }
  }

  private startAutoRefresh(): void {
    this.refreshTimer = this.scene.time.addEvent({
      delay: TICKER_REFRESH_INTERVAL,
      loop: true,
      callback: async () => {
        const fresh = getTopMarkets(15)
        if (fresh.length > 0) this.setMarkets(fresh)
        else {
          fetchAllMarkets().then(r => {
            if (r.markets.length > 0) this.setMarkets(r.markets)
          })
        }
      },
    })
  }

  setVisible(visible: boolean): void {
    this.isVisible = visible
    this.container.setVisible(visible)
    this.tickerText.setVisible(visible)
  }

  destroy(): void {
    this.refreshTimer?.destroy()
    this.container.destroy(true)
    this.tickerText.destroy()
  }
}
