import Phaser from 'phaser'
import { GAME_WIDTH, GAME_HEIGHT, WORLD_CONFIGS, PLATFORM_TEXT_COLORS, PLATFORM_COLORS } from '../config'
import { SoundManager } from '../utils/SoundManager'
import { getCachedMarkets } from '../services/PredictionService'
import type { Platform } from '../types'

export class WorldSelectScene extends Phaser.Scene {
  private selectedWorld = 0
  private worldCards: Phaser.GameObjects.Container[] = []

  constructor() {
    super({ key: 'WorldSelectScene' })
  }

  create(): void {
    this.createBackground()
    this.createTitle()
    this.createWorldCards()
    this.setupInput()
    this.updateSelection()
  }

  private createBackground(): void {
    const bg = this.add.graphics()
    bg.fillGradientStyle(0x000428, 0x000428, 0x004e92, 0x004e92, 1)
    bg.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT)
  }

  private createTitle(): void {
    this.add.text(GAME_WIDTH / 2, 40, 'SELECT WORLD', {
      fontSize: '18px', fontFamily: "'Press Start 2P', monospace",
      color: '#FFD700', stroke: '#000', strokeThickness: 4,
    }).setOrigin(0.5)

    this.add.text(GAME_WIDTH / 2, 72, 'Choose your prediction market platform', {
      fontSize: '8px', fontFamily: "'Press Start 2P', monospace", color: '#aaa',
    }).setOrigin(0.5)
  }

  private createWorldCards(): void {
    const cardW = 240, cardH = 340
    const startX = GAME_WIDTH / 2 - (WORLD_CONFIGS.length - 1) * (cardW / 2 + 20)

    WORLD_CONFIGS.forEach((world, i) => {
      const x = startX + i * (cardW + 40)
      const y = GAME_HEIGHT / 2 + 20
      const container = this.add.container(x, y)

      // Card background
      const bg = this.add.graphics()
      bg.fillStyle(0x0a0a1a, 0.9)
      bg.fillRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 8)
      bg.lineStyle(3, world.accentColor)
      bg.strokeRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 8)
      container.add(bg)

      // World number
      const worldNum = this.add.text(0, -cardH / 2 + 24, `WORLD ${i + 1}`, {
        fontSize: '10px', fontFamily: "'Press Start 2P', monospace",
        color: '#' + world.accentColor.toString(16).padStart(6, '0'),
      }).setOrigin(0.5)
      container.add(worldNum)

      // Platform logo (drawn as pixel art circle)
      const logo = this.add.graphics()
      logo.fillStyle(world.accentColor)
      logo.fillCircle(0, -50, 40)
      logo.lineStyle(3, 0xFFFFFF, 0.5)
      logo.strokeCircle(0, -50, 38)
      // Inner design
      logo.fillStyle(0xFFFFFF, 0.9)
      logo.fillRect(-2, -70, 4, 16) // vertical bar
      logo.fillRect(-8, -60, 16, 4) // horizontal bar
      container.add(logo)

      // Platform name
      const platformName = this.add.text(0, -4, world.name.split(' ')[0], {
        fontSize: '12px', fontFamily: "'Press Start 2P', monospace",
        color: '#' + world.accentColor.toString(16).padStart(6, '0'),
        stroke: '#000', strokeThickness: 2,
      }).setOrigin(0.5)
      container.add(platformName)

      // World name
      const worldName = this.add.text(0, 20, world.name, {
        fontSize: '7px', fontFamily: "'Press Start 2P', monospace",
        color: '#FFFFFF', wordWrap: { width: cardW - 20 }, align: 'center',
      }).setOrigin(0.5)
      container.add(worldName)

      // Market stats
      const markets = getCachedMarkets(world.platform)
      const avgProb = markets.length > 0
        ? Math.round(markets.reduce((s, m) => s + m.probability, 0) / markets.length * 100)
        : 0
      const totalVol = markets.reduce((s, m) => s + (m.volume24h || m.volume), 0)
      const volStr = totalVol >= 1_000_000
        ? `$${(totalVol / 1_000_000).toFixed(1)}M`
        : totalVol >= 1000 ? `$${(totalVol / 1000).toFixed(0)}K` : '$0'

      const statsText = [
        `Markets: ${markets.length}`,
        `Avg YES: ${avgProb}%`,
        `24h Vol: ${volStr}`,
      ]

      statsText.forEach((stat, si) => {
        const st = this.add.text(0, 55 + si * 20, stat, {
          fontSize: '7px', fontFamily: "'Press Start 2P', monospace", color: '#aaa',
        }).setOrigin(0.5)
        container.add(st)
      })

      // Top market preview
      if (markets.length > 0) {
        const top = markets[0]
        const topText = this.add.text(0, 125, `TOP: ${top.shortTitle}`, {
          fontSize: '6px', fontFamily: "'Press Start 2P', monospace",
          color: '#FFD700', wordWrap: { width: cardW - 30 }, align: 'center',
        }).setOrigin(0.5)
        container.add(topText)

        const probBar = this.add.graphics()
        const bw = cardW - 40
        probBar.fillStyle(0x333)
        probBar.fillRect(-bw / 2, 142, bw, 6)
        probBar.fillStyle(world.accentColor)
        probBar.fillRect(-bw / 2, 142, bw * top.probability, 6)
        container.add(probBar)

        const probLabel = this.add.text(0, 158, `${Math.round(top.probability * 100)}% YES`, {
          fontSize: '7px', fontFamily: "'Press Start 2P', monospace", color: '#FFD700',
        }).setOrigin(0.5)
        container.add(probLabel)
      }

      // Make interactive
      container.setSize(cardW, cardH)
      container.setInteractive({ useHandCursor: true })
      container.on('pointerover', () => {
        this.selectedWorld = i
        this.updateSelection()
        SoundManager.menuMove()
      })
      container.on('pointerdown', () => this.startWorld(i))

      this.worldCards.push(container)
    })
  }

  private updateSelection(): void {
    this.worldCards.forEach((card, i) => {
      const isSelected = i === this.selectedWorld
      this.tweens.add({
        targets: card,
        scaleX: isSelected ? 1.08 : 1,
        scaleY: isSelected ? 1.08 : 1,
        duration: 150,
        ease: 'Power2',
      })
      card.setAlpha(isSelected ? 1 : 0.7)
    })
  }

  private setupInput(): void {
    this.input.keyboard!.on('keydown-LEFT', () => {
      this.selectedWorld = Math.max(0, this.selectedWorld - 1)
      this.updateSelection()
      SoundManager.menuMove()
    })
    this.input.keyboard!.on('keydown-RIGHT', () => {
      this.selectedWorld = Math.min(WORLD_CONFIGS.length - 1, this.selectedWorld + 1)
      this.updateSelection()
      SoundManager.menuMove()
    })
    this.input.keyboard!.on('keydown-ENTER', () => this.startWorld(this.selectedWorld))
    this.input.keyboard!.on('keydown-SPACE', () => this.startWorld(this.selectedWorld))
    this.input.keyboard!.on('keydown-ESC', () => this.scene.start('MenuScene'))
    this.input.keyboard!.on('keydown-BACKSPACE', () => this.scene.start('MenuScene'))
  }

  private startWorld(worldIndex: number): void {
    SoundManager.menuSelect()
    this.registry.set('worldIndex', worldIndex)
    this.registry.set('currentPlatform', WORLD_CONFIGS[worldIndex].platform)
    this.scene.start('GameScene', { worldIndex, levelNumber: 1 })
  }
}
