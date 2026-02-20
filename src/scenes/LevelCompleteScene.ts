import Phaser from 'phaser'
import { GAME_WIDTH, GAME_HEIGHT, PLATFORM_TEXT_COLORS, WORLD_CONFIGS, MAX_LIVES, LEVELS_PER_WORLD } from '../config'
import { SoundManager } from '../utils/SoundManager'
import type { GameState, UnifiedMarket, Platform } from '../types'
import { submitScore } from '../db/supabase'
import { getWalletState } from '../services/WalletService'

export class LevelCompleteScene extends Phaser.Scene {
  private gameState!: GameState
  private worldIndex = 0
  private levelNumber = 1

  constructor() {
    super({ key: 'LevelCompleteScene' })
  }

  init(data: { gameState: GameState; worldIndex: number; levelNumber?: number }): void {
    this.gameState = data.gameState
    this.worldIndex = data.worldIndex
    this.levelNumber = data.levelNumber ?? 1
  }

  create(): void {
    this.createBackground()
    this.createHeader()
    this.createScoreBreakdown()
    this.createMarketInsightReport()
    this.createBadges()
    this.createButtons()

    SoundManager.levelComplete()
    this.saveScore()
  }

  private createBackground(): void {
    const bg = this.add.graphics()
    bg.fillGradientStyle(0x0d0d2b, 0x0d0d2b, 0x1a1a4a, 0x1a1a4a, 1)
    bg.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT)

    // Confetti particles
    for (let i = 0; i < 50; i++) {
      const colors = [0xFFD700, 0xFF4444, 0x44FF44, 0x4444FF, 0xFF44FF]
      const confetti = this.add.graphics()
      confetti.fillStyle(colors[Math.floor(Math.random() * colors.length)])
      confetti.fillRect(0, 0, 6, 6)
      confetti.setPosition(Math.random() * GAME_WIDTH, -20)

      this.tweens.add({
        targets: confetti,
        y: GAME_HEIGHT + 20,
        x: `+=${(Math.random() - 0.5) * 200}`,
        angle: Math.random() * 360,
        duration: 2000 + Math.random() * 2000,
        repeat: -1,
        delay: Math.random() * 2000,
      })
    }
  }

  private createHeader(): void {
    const worldName = WORLD_CONFIGS[this.worldIndex]?.name || 'WORLD'
    const isLastLevel = this.levelNumber >= LEVELS_PER_WORLD
    const nextLabel   = isLastLevel ? 'NEXT WORLD!' : `LEVEL ${this.worldIndex + 1}-${this.levelNumber + 1}`

    this.add.text(GAME_WIDTH / 2, 30, 'LEVEL COMPLETE!', {
      fontSize: '16px', fontFamily: "'Press Start 2P', monospace",
      color: '#FFD700', stroke: '#000', strokeThickness: 4,
    }).setOrigin(0.5)

    this.add.text(GAME_WIDTH / 2, 58, `${worldName}  •  STAGE ${this.worldIndex + 1}-${this.levelNumber}`, {
      fontSize: '9px', fontFamily: "'Press Start 2P', monospace", color: '#5bf',
    }).setOrigin(0.5)

    this.add.text(GAME_WIDTH / 2, 74, `UP NEXT: ${nextLabel}`, {
      fontSize: '7px', fontFamily: "'Press Start 2P', monospace", color: '#aaa',
    }).setOrigin(0.5)
  }

  private createScoreBreakdown(): void {
    const panel = this.add.graphics()
    panel.fillStyle(0x000000, 0.6)
    panel.fillRoundedRect(20, 85, 280, 180, 6)
    panel.lineStyle(2, 0xFFD700, 0.8)
    panel.strokeRoundedRect(20, 85, 280, 180, 6)

    this.add.text(160, 100, 'SCORE BREAKDOWN', {
      fontSize: '8px', fontFamily: "'Press Start 2P', monospace", color: '#FFD700',
    }).setOrigin(0.5)

    const rows = [
      { label: 'FINAL SCORE', value: this.gameState.score.toString().padStart(8, '0'), color: '#FFD700' },
      { label: 'INSIGHT SCORE', value: this.gameState.insightScore.toString(), color: '#5bf' },
      { label: 'COINS', value: this.gameState.coins.toString(), color: '#FFD700' },
      { label: 'POLYMARKET', value: `${this.gameState.platformCoins.polymarket || 0} coins`, color: '#3498db' },
      { label: 'KALSHI', value: `${this.gameState.platformCoins.kalshi || 0} coins`, color: '#e74c3c' },
      { label: 'OPINION', value: `${this.gameState.platformCoins.opinion || 0} coins`, color: '#9b59b6' },
    ]

    rows.forEach((row, i) => {
      this.add.text(35, 122 + i * 22, row.label + ':', {
        fontSize: '7px', fontFamily: "'Press Start 2P', monospace", color: '#aaa',
      })
      this.add.text(285, 122 + i * 22, row.value, {
        fontSize: '7px', fontFamily: "'Press Start 2P', monospace", color: row.color,
      }).setOrigin(1, 0)
    })
  }

  private createMarketInsightReport(): void {
    const markets = this.gameState.collectedMarkets.slice(0, 8)
    if (markets.length === 0) return

    const panel = this.add.graphics()
    panel.fillStyle(0x000000, 0.6)
    panel.fillRoundedRect(310, 85, GAME_WIDTH - 330, 380, 6)
    panel.lineStyle(2, 0x5bf, 0.6)
    panel.strokeRoundedRect(310, 85, GAME_WIDTH - 330, 380, 6)

    this.add.text(GAME_WIDTH / 2 + 80, 100, 'MARKET INSIGHT REPORT', {
      fontSize: '8px', fontFamily: "'Press Start 2P', monospace", color: '#5bf',
    }).setOrigin(0.5)

    const chartWidth = GAME_WIDTH - 380
    const chartX = 325

    markets.forEach((m, i) => {
      const y = 122 + i * 42
      const color = PLATFORM_TEXT_COLORS[m.platform] || '#FFD700'
      const prob = m.probability
      const probPct = Math.round(prob * 100)

      // Platform tag
      this.add.text(chartX, y, `[${m.platform.substring(0,4).toUpperCase()}]`, {
        fontSize: '6px', fontFamily: "'Press Start 2P', monospace", color,
      })

      // Title — clickable link to real market
      const titleText = this.add.text(chartX + 48, y, `${m.shortTitle} ▶`, {
        fontSize: '6px', fontFamily: "'Press Start 2P', monospace", color: '#ddd',
        wordWrap: { width: chartWidth - 80 },
      }).setInteractive({ useHandCursor: true })
      titleText.on('pointerover', () => titleText.setColor('#FFD700'))
      titleText.on('pointerout', () => titleText.setColor('#ddd'))
      titleText.on('pointerdown', () => m.url && window.open(m.url, '_blank'))

      // Probability bar
      const barW = chartWidth - 10
      const barBg = this.add.graphics()
      barBg.fillStyle(0x222222)
      barBg.fillRect(chartX, y + 14, barW, 8)

      // Colored fill
      const fillColor = prob > 0.65 ? 0x27ae60 : prob < 0.35 ? 0xe74c3c : 0xf39c12
      barBg.fillStyle(fillColor)
      barBg.fillRect(chartX, y + 14, barW * prob, 8)

      // Border
      barBg.lineStyle(1, 0x555555)
      barBg.strokeRect(chartX, y + 14, barW, 8)

      // Percentage
      this.add.text(chartX + barW + 5, y + 18, `${probPct}%`, {
        fontSize: '7px', fontFamily: "'Press Start 2P', monospace", color: '#FFD700',
      }).setOrigin(0, 0.5)

      // YES indicator
      if (prob > 0.5) {
        this.add.text(chartX + barW * prob - 2, y + 10, '↑', {
          fontSize: '8px', color: '#27ae60',
        }).setOrigin(1, 1)
      }
    })

    // Legend
    const legendY = 475
    this.add.graphics().fillStyle(0x27ae60).fillRect(325, legendY, 12, 8)
    this.add.text(340, legendY, '>65% YES', { fontSize: '6px', fontFamily: "'Press Start 2P', monospace", color: '#27ae60' })

    this.add.graphics().fillStyle(0xf39c12).fillRect(430, legendY, 12, 8)
    this.add.text(445, legendY, '35-65%', { fontSize: '6px', fontFamily: "'Press Start 2P', monospace", color: '#f39c12' })

    this.add.graphics().fillStyle(0xe74c3c).fillRect(515, legendY, 12, 8)
    this.add.text(530, legendY, '<35% YES', { fontSize: '6px', fontFamily: "'Press Start 2P', monospace", color: '#e74c3c' })
  }

  private createBadges(): void {
    const badges: { condition: boolean; text: string; color: string }[] = [
      {
        condition: this.gameState.coins >= 10,
        text: '🔵 COIN MASTER',
        color: '#FFD700',
      },
      {
        condition: Object.values(this.gameState.platformCoins).every(v => v > 0),
        text: '🌟 CROSS-PLATFORM',
        color: '#FF9800',
      },
      {
        condition: this.gameState.insightScore >= 500,
        text: '📊 DATA ANALYST',
        color: '#5bf',
      },
      {
        condition: this.gameState.lives === MAX_LIVES,
        text: '💪 PERFECT RUN',
        color: '#27ae60',
      },
    ]

    const earned = badges.filter(b => b.condition)
    if (earned.length === 0) return

    const badgePanel = this.add.graphics()
    badgePanel.fillStyle(0x000000, 0.5)
    badgePanel.fillRoundedRect(20, 275, 280, 90, 6)

    this.add.text(160, 288, 'BADGES EARNED', {
      fontSize: '7px', fontFamily: "'Press Start 2P', monospace", color: '#FFD700',
    }).setOrigin(0.5)

    earned.slice(0, 4).forEach((b, i) => {
      this.add.text(35, 305 + i * 18, b.text, {
        fontSize: '7px', fontFamily: "'Press Start 2P', monospace", color: b.color,
      })
    })
  }

  private createButtons(): void {
    const btns = [
      { label: 'PLAY NEXT', key: 'ENTER', action: () => this.playNext(), x: GAME_WIDTH / 4 },
      { label: 'WORLD SELECT', key: 'ESC', action: () => this.scene.start('WorldSelectScene'), x: GAME_WIDTH / 2 },
      { label: 'LEADERBOARD', key: 'L', action: () => this.scene.start('LeaderboardScene'), x: (GAME_WIDTH * 3) / 4 },
    ]

    btns.forEach(btn => {
      const b = this.add.text(btn.x, GAME_HEIGHT - 45, btn.label, {
        fontSize: '9px', fontFamily: "'Press Start 2P', monospace",
        color: '#FFD700', stroke: '#000', strokeThickness: 2,
        backgroundColor: '#00000099', padding: { x: 8, y: 6 },
      }).setOrigin(0.5).setInteractive({ useHandCursor: true })

      b.on('pointerover', () => b.setColor('#FF9800'))
      b.on('pointerout', () => b.setColor('#FFD700'))
      b.on('pointerdown', btn.action)
    })

    this.input.keyboard!.on('keydown-ENTER', () => this.playNext())
    this.input.keyboard!.on('keydown-ESC', () => this.scene.start('WorldSelectScene'))
    this.input.keyboard!.on('keydown-L', () => this.scene.start('LeaderboardScene'))

    // Polymarket CTA
    const polyMarkets = this.gameState.collectedMarkets.filter(m => m.platform === 'polymarket').slice(0, 1)
    const ctaText = polyMarkets.length > 0
      ? `Trade "${polyMarkets[0].shortTitle}" on polymarket.com`
      : 'Explore live markets at polymarket.com'

    const cta = this.add.text(GAME_WIDTH / 2, GAME_HEIGHT - 20,
      `◆ ${ctaText.toUpperCase()} ◆`, {
      fontSize: '6px', fontFamily: "'Press Start 2P', monospace", color: '#3498db',
      stroke: '#000', strokeThickness: 1,
    }).setOrigin(0.5).setInteractive({ useHandCursor: true })

    cta.on('pointerover', () => cta.setColor('#5bf'))
    cta.on('pointerout', () => cta.setColor('#3498db'))
    cta.on('pointerdown', () => window.open('https://polymarket.com', '_blank'))

    // Blinking animation
    this.tweens.add({
      targets: cta, alpha: 0.4, duration: 800, yoyo: true, repeat: -1,
    })
  }

  private playNext(): void {
    SoundManager.menuSelect()
    if (this.levelNumber < LEVELS_PER_WORLD) {
      // Next level in same world — carry over score and lives
      const nextState = { ...this.gameState, level: this.levelNumber + 1 }
      this.scene.start('GameScene', {
        worldIndex: this.worldIndex,
        levelNumber: this.levelNumber + 1,
        carryState: nextState,
      })
    } else {
      // All levels done → next world
      const nextWorld = (this.worldIndex + 1) % WORLD_CONFIGS.length
      this.scene.start('GameScene', { worldIndex: nextWorld, levelNumber: 1 })
    }
  }

  private async saveScore(): Promise<void> {
    const wallet = getWalletState()
    const topPlatform = Object.entries(this.gameState.platformCoins)
      .sort(([, a], [, b]) => b - a)[0]?.[0] as Platform || 'polymarket'

    const username = wallet.shortAddress
      ? `${wallet.shortAddress}`
      : `PLAYER_${Math.floor(Math.random() * 9999)}`

    await submitScore({
      username,
      wallet_address: wallet.address ?? undefined,
      score: this.gameState.score,
      insight_score: this.gameState.insightScore,
      platform: topPlatform,
      platform_coins: this.gameState.platformCoins,
    })
  }

}
