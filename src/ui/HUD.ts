import Phaser from 'phaser'
import type { GameState, UnifiedMarket } from '../types'
import { PLATFORM_TEXT_COLORS, GAME_WIDTH, MAX_LIVES } from '../config'

export class HUD {
  private scene: Phaser.Scene
  private container: Phaser.GameObjects.Container
  private scoreText!: Phaser.GameObjects.Text
  private insightText!: Phaser.GameObjects.Text
  private coinsText!: Phaser.GameObjects.Text
  private livesText!: Phaser.GameObjects.Text
  private worldText!: Phaser.GameObjects.Text
  private platformCoinsContainer!: Phaser.GameObjects.Container
  private livesIcons: Phaser.GameObjects.Graphics[] = []
  private lastInsightMarket: UnifiedMarket | null = null
  private insightPopup: Phaser.GameObjects.Container | null = null
  private intelPopup: Phaser.GameObjects.Container | null = null

  constructor(scene: Phaser.Scene) {
    this.scene = scene
    this.container = scene.add.container(0, 0).setScrollFactor(0).setDepth(100)
    this.create()
  }

  private create(): void {
    const bg = this.scene.add.graphics()
    bg.fillStyle(0x000000, 0.7)
    bg.fillRect(0, 0, GAME_WIDTH, 50)
    this.container.add(bg)

    // Score
    this.scene.add.text(10, 5, 'SCORE', {
      fontSize: '7px', fontFamily: "'Press Start 2P', monospace", color: '#aaa'
    }).setScrollFactor(0).setDepth(101)
    this.scoreText = this.scene.add.text(10, 16, '0', {
      fontSize: '12px', fontFamily: "'Press Start 2P', monospace", color: '#FFD700'
    }).setScrollFactor(0).setDepth(101)

    // Insight score
    this.scene.add.text(130, 5, 'INSIGHT', {
      fontSize: '7px', fontFamily: "'Press Start 2P', monospace", color: '#aaa'
    }).setScrollFactor(0).setDepth(101)
    this.insightText = this.scene.add.text(130, 16, '0', {
      fontSize: '12px', fontFamily: "'Press Start 2P', monospace", color: '#5bf'
    }).setScrollFactor(0).setDepth(101)

    // Platform coins
    const platforms: Array<{ key: string; label: string; color: string }> = [
      { key: 'polymarket', label: 'POLY', color: '#3498db' },
      { key: 'kalshi', label: 'KAL', color: '#e74c3c' },
      { key: 'opinion', label: 'OPN', color: '#9b59b6' },
    ]

    platforms.forEach((p, i) => {
      const sx = 270 + i * 90
      this.scene.add.text(sx, 5, p.label, {
        fontSize: '6px', fontFamily: "'Press Start 2P', monospace", color: p.color
      }).setScrollFactor(0).setDepth(101)
      this.scene.add.text(sx, 16, '0', {
        fontSize: '10px', fontFamily: "'Press Start 2P', monospace", color: p.color,
        name: `coins_${p.key}`
      }).setScrollFactor(0).setDepth(101).setName(`coins_${p.key}`)
    })

    // Lives
    this.scene.add.text(560, 5, 'LIVES', {
      fontSize: '7px', fontFamily: "'Press Start 2P', monospace", color: '#aaa'
    }).setScrollFactor(0).setDepth(101)
    this.livesText = this.scene.add.text(560, 16, '♥'.repeat(MAX_LIVES), {
      fontSize: '12px', fontFamily: "'Press Start 2P', monospace", color: '#ff4444'
    }).setScrollFactor(0).setDepth(101)

    // World info (right side)
    this.worldText = this.scene.add.text(GAME_WIDTH - 10, 14, 'WORLD 1-1', {
      fontSize: '9px', fontFamily: "'Press Start 2P', monospace", color: '#FFD700',
    }).setOrigin(1, 0.5).setScrollFactor(0).setDepth(101)
  }

  update(state: GameState): void {
    this.scoreText.setText(state.score.toString().padStart(8, '0'))
    this.insightText.setText(state.insightScore.toString().padStart(5, '0'))

    // Platform coins
    const platforms = ['polymarket', 'kalshi', 'opinion'] as const
    platforms.forEach((p, i) => {
      const text = this.scene.children.getByName(`coins_${p}`) as Phaser.GameObjects.Text
      if (text) text.setText((state.platformCoins[p] || 0).toString())
    })

    // Lives
    const hearts = '♥'.repeat(Math.max(0, state.lives)) + '♡'.repeat(Math.max(0, MAX_LIVES - state.lives))
    this.livesText.setText(hearts)

    this.worldText.setText(`W${state.world}-${state.level}`)
  }

  showCoinCollect(market: UnifiedMarket, x: number, y: number): void {
    const color = PLATFORM_TEXT_COLORS[market.platform] || '#FFD700'
    const probPct = Math.round(market.probability * 100)

    // Floating market info
    const container = this.scene.add.container(x, y - 20).setDepth(200)
    const bg = this.scene.add.graphics()
    const text = this.scene.add.text(0, 0,
      `${market.platform.toUpperCase()}\n${market.shortTitle}\nYES: ${probPct}%`,
      {
        fontSize: '7px',
        fontFamily: "'Press Start 2P', monospace",
        color,
        stroke: '#000',
        strokeThickness: 2,
        align: 'center',
        backgroundColor: '#000000cc',
        padding: { x: 6, y: 4 },
      }
    ).setOrigin(0.5, 0)

    container.add([bg, text])

    this.scene.tweens.add({
      targets: container,
      y: y - 100,
      alpha: 0,
      duration: 2500,
      ease: 'Power2',
      onComplete: () => container.destroy(),
    })
  }

  showInsightReport(markets: UnifiedMarket[]): void {
    if (this.insightPopup) return

    const bg = this.scene.add.graphics().setScrollFactor(0).setDepth(500)
    bg.fillStyle(0x000000, 0.9)
    bg.fillRoundedRect(100, 60, GAME_WIDTH - 200, 400, 8)
    bg.lineStyle(2, 0xFFD700)
    bg.strokeRoundedRect(100, 60, GAME_WIDTH - 200, 400, 8)

    const title = this.scene.add.text(GAME_WIDTH / 2, 90, 'MARKET INSIGHT REPORT', {
      fontSize: '10px', fontFamily: "'Press Start 2P', monospace", color: '#FFD700',
    }).setOrigin(0.5).setScrollFactor(0).setDepth(501)

    this.insightPopup = this.scene.add.container(0, 0).setScrollFactor(0).setDepth(500)
    this.insightPopup.add([bg, title])

    markets.slice(0, 8).forEach((m, i) => {
      const yPos = 130 + i * 38
      const color = PLATFORM_TEXT_COLORS[m.platform]
      const probPct = Math.round(m.probability * 100)
      const barWidth = Math.floor((GAME_WIDTH - 280) * m.probability)

      // Background bar
      const barBg = this.scene.add.graphics().setScrollFactor(0).setDepth(501)
      barBg.fillStyle(0x333333)
      barBg.fillRect(110, yPos + 18, GAME_WIDTH - 280, 6)

      // Probability bar
      barBg.fillStyle(parseInt(color.replace('#', '0x')))
      barBg.fillRect(110, yPos + 18, barWidth, 6)

      const mText = this.scene.add.text(110, yPos, `[${m.platform.substring(0,4).toUpperCase()}] ${m.shortTitle}`, {
        fontSize: '7px', fontFamily: "'Press Start 2P', monospace", color,
        wordWrap: { width: GAME_WIDTH - 220 },
      }).setScrollFactor(0).setDepth(502)

      const probText = this.scene.add.text(GAME_WIDTH - 110, yPos + 10, `${probPct}%`, {
        fontSize: '9px', fontFamily: "'Press Start 2P', monospace", color: '#FFD700',
      }).setOrigin(1, 0.5).setScrollFactor(0).setDepth(502)

      this.insightPopup!.add([barBg, mText, probText])
    })

    // Close hint
    this.scene.add.text(GAME_WIDTH / 2, 440, 'PRESS ENTER TO CONTINUE', {
      fontSize: '8px', fontFamily: "'Press Start 2P', monospace", color: '#888',
    }).setOrigin(0.5).setScrollFactor(0).setDepth(502)
      .setName('insight_close_hint')
  }

  hideInsightReport(): void {
    if (this.insightPopup) {
      this.insightPopup.destroy(true)
      this.insightPopup = null
    }
    const hint = this.scene.children.getByName('insight_close_hint')
    hint?.destroy()
  }

  get isIntelOpen(): boolean { return !!this.intelPopup }

  showMarketIntel(markets: UnifiedMarket[]): void {
    if (this.intelPopup) {
      this.intelPopup.destroy(true)
      this.intelPopup = null
      return
    }

    const container = this.scene.add.container(0, 0).setScrollFactor(0).setDepth(600)

    const bg = this.scene.add.graphics().setScrollFactor(0).setDepth(601)
    bg.fillStyle(0x000000, 0.93)
    bg.fillRoundedRect(60, 35, GAME_WIDTH - 120, 470, 10)
    bg.lineStyle(2, 0x5bf)
    bg.strokeRoundedRect(60, 35, GAME_WIDTH - 120, 470, 10)
    container.add(bg)

    container.add(this.scene.add.text(GAME_WIDTH / 2, 68, 'MARKET INTELLIGENCE', {
      fontSize: '11px', fontFamily: "'Press Start 2P', monospace", color: '#5bf',
    }).setOrigin(0.5).setScrollFactor(0).setDepth(602))

    container.add(this.scene.add.text(GAME_WIDTH / 2, 90, 'HOW REAL MARKETS SHAPE THIS GAME', {
      fontSize: '7px', fontFamily: "'Press Start 2P', monospace", color: '#aaa',
    }).setOrigin(0.5).setScrollFactor(0).setDepth(602))

    // Platform comparison table
    const platforms: Array<{ key: string; label: string; color: string; desc: string }> = [
      { key: 'polymarket', label: 'POLYMARKET', color: '#3498db', desc: 'USDC-collateralized on Polygon.\nTraders bet real $ on outcomes.\n2% fee. Resolves via UMA oracle.' },
      { key: 'kalshi', label: 'KALSHI', color: '#e74c3c', desc: 'CFTC-regulated US exchange.\nLegal event contracts, $0.01-$1.\nSettles via official public data.' },
      { key: 'opinion', label: 'OPINION.TRADE', color: '#9b59b6', desc: 'BSC-based community platform.\nCrowd-sourced predictions.\nSettles via community consensus.' },
    ]

    platforms.forEach((p, i) => {
      const yBase = 118 + i * 80
      const pMarkets = markets.filter(m => m.platform === p.key)
      const count = pMarkets.length
      const avgProb = count > 0 ? Math.round(pMarkets.reduce((s, m) => s + m.probability, 0) / count * 100) : 0

      const pBg = this.scene.add.graphics().setScrollFactor(0).setDepth(601)
      pBg.fillStyle(parseInt(p.color.replace('#', '0x')), 0.12)
      pBg.fillRoundedRect(70, yBase, GAME_WIDTH - 140, 72, 6)
      pBg.lineStyle(1, parseInt(p.color.replace('#', '0x')), 0.5)
      pBg.strokeRoundedRect(70, yBase, GAME_WIDTH - 140, 72, 6)
      container.add(pBg)

      container.add(this.scene.add.text(84, yBase + 10, p.label, {
        fontSize: '8px', fontFamily: "'Press Start 2P', monospace", color: p.color,
      }).setScrollFactor(0).setDepth(602))

      container.add(this.scene.add.text(84, yBase + 28, p.desc, {
        fontSize: '6px', fontFamily: "'Press Start 2P', monospace", color: '#ccc',
        lineSpacing: 3,
      }).setScrollFactor(0).setDepth(602))

      const totalVol = pMarkets.reduce((s, m) => s + (m.volume || 0), 0)
      const volStr = totalVol >= 1_000_000 ? `$${(totalVol / 1_000_000).toFixed(1)}M`
        : totalVol >= 1_000 ? `$${(totalVol / 1_000).toFixed(0)}K` : `$${totalVol.toFixed(0)}`

      container.add(this.scene.add.text(GAME_WIDTH - 80, yBase + 10, `${count} mkts`, {
        fontSize: '7px', fontFamily: "'Press Start 2P', monospace", color: p.color,
      }).setOrigin(1, 0).setScrollFactor(0).setDepth(602))

      container.add(this.scene.add.text(GAME_WIDTH - 80, yBase + 26, `avg ${avgProb}%`, {
        fontSize: '7px', fontFamily: "'Press Start 2P', monospace", color: '#FFD700',
      }).setOrigin(1, 0).setScrollFactor(0).setDepth(602))

      container.add(this.scene.add.text(GAME_WIDTH - 80, yBase + 44, `vol ${volStr}`, {
        fontSize: '6px', fontFamily: "'Press Start 2P', monospace", color: '#aaa',
      }).setOrigin(1, 0).setScrollFactor(0).setDepth(602))
    })

    // Gameplay legend
    const legendY = 365
    container.add(this.scene.add.text(GAME_WIDTH / 2, legendY, 'MARKET → GAMEPLAY', {
      fontSize: '8px', fontFamily: "'Press Start 2P', monospace", color: '#FFD700',
    }).setOrigin(0.5).setScrollFactor(0).setDepth(602))

    const legends = [
      { color: '#00ff88', text: 'Prob >75% → SPEED SURGE + coin shower' },
      { color: '#ff4444', text: 'Prob <25% → MARKET CRASH! enemies berserk' },
      { color: '#FFD700', text: 'Prob 45-55% → VOLATILE! camera shake' },
      { color: '#5bf',    text: 'Enemy speed ← market uncertainty score' },
      { color: '#aaa',    text: 'High volume markets → faster coin spawns' },
    ]
    legends.forEach((l, i) => {
      container.add(this.scene.add.text(84, legendY + 18 + i * 16, `• ${l.text}`, {
        fontSize: '6px', fontFamily: "'Press Start 2P', monospace", color: l.color,
      }).setScrollFactor(0).setDepth(602))
    })

    // Risk disclaimer
    const disclaimerY = legendY + 18 + legends.length * 16 + 6
    container.add(this.scene.add.text(GAME_WIDTH / 2, disclaimerY,
      'EDUCATIONAL ONLY — NOT FINANCIAL ADVICE', {
      fontSize: '5px', fontFamily: "'Press Start 2P', monospace", color: '#555',
    }).setOrigin(0.5).setScrollFactor(0).setDepth(602))

    container.add(this.scene.add.text(GAME_WIDTH / 2, disclaimerY + 14,
      'Prediction markets carry risk. Always DYOR.', {
      fontSize: '5px', fontFamily: "'Press Start 2P', monospace", color: '#444',
    }).setOrigin(0.5).setScrollFactor(0).setDepth(602))

    container.add(this.scene.add.text(GAME_WIDTH / 2, 485, 'PRESS M TO CLOSE', {
      fontSize: '7px', fontFamily: "'Press Start 2P', monospace", color: '#555',
    }).setOrigin(0.5).setScrollFactor(0).setDepth(602))

    this.intelPopup = container
  }

  hideMarketIntel(): void {
    if (this.intelPopup) {
      this.intelPopup.destroy(true)
      this.intelPopup = null
    }
  }
}
