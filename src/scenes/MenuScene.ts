import Phaser from 'phaser'
import { GAME_WIDTH, GAME_HEIGHT, WORLD_CONFIGS, PLATFORM_COLORS } from '../config'
import { SoundManager } from '../utils/SoundManager'
import { getTopMarkets, getCachedMarkets } from '../services/PredictionService'
import { connectWallet, onWalletChange } from '../services/WalletService'
import type { UnifiedMarket } from '../types'

export class MenuScene extends Phaser.Scene {
  private selectedOption = 0
  private optionTexts: Phaser.GameObjects.Text[] = []
  private enterKey!: Phaser.Input.Keyboard.Key
  private upKey!: Phaser.Input.Keyboard.Key
  private downKey!: Phaser.Input.Keyboard.Key
  private topMarkets: UnifiedMarket[] = []
  private marketDisplayIndex = 0
  private marketTimer = 0
  private bgm: NodeJS.Timeout | null = null
  private animTween: Phaser.Tweens.Tween | null = null

  constructor() {
    super({ key: 'MenuScene' })
  }

  create(): void {
    this.topMarkets = getTopMarkets(9)
    this.createBackground()
    this.createTitle()
    this.createMenu()
    this.createMarketTicker()
    this.createPlatformLogos()
    this.createStatsDisplay()
    this.createWalletButton()
    this.setupInput()

    SoundManager.init()
    this.bgm = SoundManager.playBGM(0)

    if (this.registry.get('isDailyReset')) {
      this.registry.set('isDailyReset', false)
      this.showDailyResetBanner()
    }
  }

  private showDailyResetBanner(): void {
    const today = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' })

    const banner = this.add.text(GAME_WIDTH / 2, -40, `★ NEW DAY ${today} — FRESH MARKETS LOADED! ★`, {
      fontSize: '8px', fontFamily: "'Press Start 2P', monospace",
      color: '#000', backgroundColor: '#FFD700',
      padding: { x: 14, y: 8 },
    }).setOrigin(0.5).setScrollFactor(0).setDepth(500)

    // Slide down, hold, then slide back up
    this.tweens.add({
      targets: banner,
      y: 18,
      duration: 400,
      ease: 'Back.easeOut',
      onComplete: () => {
        this.time.delayedCall(3000, () => {
          this.tweens.add({
            targets: banner,
            y: -40,
            alpha: 0,
            duration: 400,
            onComplete: () => banner.destroy(),
          })
        })
      },
    })
  }

  private createWalletButton(): void {
    const btn = this.add.text(GAME_WIDTH - 12, 12, '[ CONNECT WALLET ]', {
      fontSize: '7px', fontFamily: "'Press Start 2P', monospace",
      color: '#FFD700', backgroundColor: '#00000099', padding: { x: 6, y: 4 },
    }).setOrigin(1, 0).setInteractive({ useHandCursor: true })

    const unsub = onWalletChange(state => {
      if (state.connected && state.shortAddress) {
        btn.setText(`✓ ${state.shortAddress}`)
        btn.setColor('#00ff88')
      } else {
        btn.setText('[ CONNECT WALLET ]')
        btn.setColor('#FFD700')
      }
    })

    btn.on('pointerover', () => btn.setAlpha(0.8))
    btn.on('pointerout', () => btn.setAlpha(1))
    btn.on('pointerdown', async () => {
      btn.setText('connecting...')
      await connectWallet()
    })

    this.events.once('shutdown', unsub)
    this.events.once('destroy', unsub)
  }

  private createBackground(): void {
    // Gradient sky
    const bg = this.add.graphics()
    bg.fillGradientStyle(0x001f5b, 0x001f5b, 0x003994, 0x003994, 1)
    bg.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT)

    // Stars
    for (let i = 0; i < 100; i++) {
      const star = this.add.graphics()
      const x = Math.random() * GAME_WIDTH
      const y = Math.random() * GAME_HEIGHT * 0.7
      const size = Math.random() * 2 + 0.5
      star.fillStyle(0xFFFFFF, Math.random() * 0.6 + 0.4)
      star.fillRect(x, y, size, size)

      // Twinkle
      this.tweens.add({
        targets: star,
        alpha: { from: 0.2, to: 1 },
        duration: 1000 + Math.random() * 2000,
        yoyo: true,
        repeat: -1,
        delay: Math.random() * 2000,
      })
    }

    // Ground
    const ground = this.add.graphics()
    ground.fillStyle(0x1a5276)
    ground.fillRect(0, GAME_HEIGHT - 60, GAME_WIDTH, 60)
    ground.lineStyle(2, 0x5dade2)
    ground.lineBetween(0, GAME_HEIGHT - 60, GAME_WIDTH, GAME_HEIGHT - 60)
  }

  private createTitle(): void {
    // Shadow title
    this.add.text(GAME_WIDTH / 2 + 4, 74, 'MARKET', {
      fontSize: '32px', fontFamily: "'Press Start 2P', monospace", color: '#FF6B00',
    }).setOrigin(0.5)

    this.add.text(GAME_WIDTH / 2 + 4, 114, 'MARIO', {
      fontSize: '38px', fontFamily: "'Press Start 2P', monospace", color: '#FF6B00',
    }).setOrigin(0.5)

    // Main title
    const title1 = this.add.text(GAME_WIDTH / 2, 70, 'MARKET', {
      fontSize: '32px', fontFamily: "'Press Start 2P', monospace", color: '#FFD700',
      stroke: '#000', strokeThickness: 4,
    }).setOrigin(0.5)

    const title2 = this.add.text(GAME_WIDTH / 2, 110, 'MARIO', {
      fontSize: '38px', fontFamily: "'Press Start 2P', monospace", color: '#FF4444',
      stroke: '#000', strokeThickness: 4,
    }).setOrigin(0.5)

    // Subtitle
    this.add.text(GAME_WIDTH / 2, 158, 'PREDICTION MARKET EXPLORER', {
      fontSize: '9px', fontFamily: "'Press Start 2P', monospace", color: '#5bf',
    }).setOrigin(0.5)

    // Bounce animation on title
    this.tweens.add({
      targets: [title1, title2],
      y: '-=8',
      duration: 1200,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    })
  }

  private createMenu(): void {
    const options = ['▶ PLAY', '🏆 LEADERBOARD', 'ℹ ABOUT']
    const startY = 270

    options.forEach((opt, i) => {
      const text = this.add.text(GAME_WIDTH / 2, startY + i * 48, opt, {
        fontSize: '14px', fontFamily: "'Press Start 2P', monospace",
        color: i === 0 ? '#FFD700' : '#FFFFFF',
        stroke: '#000', strokeThickness: 3,
      }).setOrigin(0.5)

      this.optionTexts.push(text)
    })

    this.updateMenuSelection()
  }

  private createMarketTicker(): void {
    if (this.topMarkets.length === 0) return

    const tickerY = GAME_HEIGHT - 30
    const bg = this.add.graphics()
    bg.fillStyle(0x000000, 0.8)
    bg.fillRect(0, tickerY - 2, GAME_WIDTH, 32)

    const marketTexts = this.topMarkets.slice(0, 5).map((m, i) => {
      const prob = Math.round(m.probability * 100)
      const color = PLATFORM_COLORS[m.platform]
      return `[${m.platform.substring(0,4).toUpperCase()}] ${m.shortTitle} ${prob}%`
    }).join('   ◆   ')

    const ticker = this.add.text(GAME_WIDTH, tickerY + 6, marketTexts, {
      fontSize: '7px', fontFamily: "'Press Start 2P', monospace", color: '#FFD700',
    })

    this.tweens.add({
      targets: ticker,
      x: -ticker.width - 10,
      duration: marketTexts.length * 80,
      repeat: -1,
      ease: 'Linear',
    })
  }

  private createPlatformLogos(): void {
    const platforms = [
      { name: 'POLYMARKET', color: '#3498db', x: GAME_WIDTH / 2 - 200 },
      { name: 'KALSHI', color: '#e74c3c', x: GAME_WIDTH / 2 },
      { name: 'OPINION', color: '#9b59b6', x: GAME_WIDTH / 2 + 200 },
    ]

    platforms.forEach(p => {
      this.add.text(p.x, 200, p.name, {
        fontSize: '8px', fontFamily: "'Press Start 2P', monospace",
        color: p.color, stroke: '#000', strokeThickness: 2,
      }).setOrigin(0.5)
    })
  }

  private createStatsDisplay(): void {
    const platforms = ['polymarket', 'kalshi', 'opinion'] as const
    const statTexts: Phaser.GameObjects.Text[] = []

    platforms.forEach((p, i) => {
      const x = 130 + i * 250
      const txt = this.add.text(x, 220, 'loading...', {
        fontSize: '7px', fontFamily: "'Press Start 2P', monospace", color: '#888',
      }).setOrigin(0.5)
      statTexts.push(txt)
    })

    // Update stats once (data should be in cache from PreloadScene)
    const updateStats = () => {
      platforms.forEach((p, i) => {
        const pMarkets = getCachedMarkets(p)
        const count = pMarkets.length
        const avgProb = count > 0
          ? Math.round(pMarkets.reduce((s, m) => s + m.probability, 0) / count * 100)
          : 0
        statTexts[i].setText(count > 0 ? `${count} mkts | avg ${avgProb}%` : 'no data')
      })
    }

    // Try immediately, then retry after 1s in case cache isn't ready
    updateStats()
    this.time.delayedCall(1000, updateStats)
  }

  private setupInput(): void {
    this.enterKey = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.ENTER)
    this.upKey = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.UP)
    this.downKey = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.DOWN)

    this.input.keyboard!.on('keydown-UP', () => this.moveSelection(-1))
    this.input.keyboard!.on('keydown-DOWN', () => this.moveSelection(1))
    this.input.keyboard!.on('keydown-ENTER', () => this.selectOption())
    this.input.keyboard!.on('keydown-SPACE', () => this.selectOption())

    // Touch/click for mobile
    this.optionTexts.forEach((text, i) => {
      text.setInteractive({ useHandCursor: true })
      text.on('pointerover', () => {
        this.selectedOption = i
        this.updateMenuSelection()
        SoundManager.menuMove()
      })
      text.on('pointerdown', () => this.selectOption())
    })
  }

  private moveSelection(dir: number): void {
    this.selectedOption = (this.selectedOption + dir + this.optionTexts.length) % this.optionTexts.length
    this.updateMenuSelection()
    SoundManager.menuMove()
  }

  private updateMenuSelection(): void {
    this.optionTexts.forEach((text, i) => {
      if (i === this.selectedOption) {
        text.setColor('#FFD700')
        text.setText(text.text.startsWith('▶') ? text.text : '▶ ' + text.text.replace('▶ ', ''))
        this.tweens.add({ targets: text, scaleX: 1.1, scaleY: 1.1, duration: 100, yoyo: true })
      } else {
        text.setColor('#FFFFFF')
      }
    })
  }

  private selectOption(): void {
    SoundManager.menuSelect()
    if (this.bgm) clearInterval(this.bgm)

    switch (this.selectedOption) {
      case 0: this.scene.start('WorldSelectScene'); break
      case 1: this.scene.start('LeaderboardScene'); break
      case 2: this.showAbout(); break
    }
  }

  private showAbout(): void {
    const bg = this.add.graphics()
    bg.fillStyle(0x000000, 0.9)
    bg.fillRoundedRect(80, 100, GAME_WIDTH - 160, 340, 8)
    bg.lineStyle(2, 0xFFD700)
    bg.strokeRoundedRect(80, 100, GAME_WIDTH - 160, 340, 8)

    this.add.text(GAME_WIDTH / 2, 130, 'ABOUT MARKETMARIO', {
      fontSize: '9px', fontFamily: "'Press Start 2P', monospace", color: '#FFD700',
    }).setOrigin(0.5)

    const info = [
      'Real prediction market data from:',
      '• POLYMARKET (gamma-api.polymarket.com)',
      '  pUSD collateral, read-only viewer mode',
      '• KALSHI (trading-api.kalshi.com)',
      '• OPINION TRADE (opinion.trade)',
      '',
      'Collect PROBABILITY COINS to learn',
      'real market insights!',
      '',
      'Cross-platform prediction explorer',
      'built for education & data visualization.',
    ]

    info.forEach((line, i) => {
      this.add.text(100, 165 + i * 22, line, {
        fontSize: '7px', fontFamily: "'Press Start 2P', monospace",
        color: line.startsWith('•') ? '#5bf' : '#ddd',
        wordWrap: { width: GAME_WIDTH - 200 },
      })
    })

    this.add.text(GAME_WIDTH / 2, 400, 'PRESS ESC TO CLOSE', {
      fontSize: '8px', fontFamily: "'Press Start 2P', monospace", color: '#888',
    }).setOrigin(0.5)

    this.input.keyboard!.once('keydown-ESC', () => this.scene.restart())
  }

  update(): void { }

  shutdown(): void {
    if (this.bgm) clearInterval(this.bgm)
  }
}
