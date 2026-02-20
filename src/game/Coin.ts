import Phaser from 'phaser'
import type { UnifiedMarket } from '../types'
import { PLATFORM_COLORS } from '../config'
import { SoundManager } from '../utils/SoundManager'

export class Coin extends Phaser.Physics.Arcade.Sprite {
  public marketData: UnifiedMarket | null = null
  private label!: Phaser.GameObjects.Text
  private probBar!: Phaser.GameObjects.Graphics
  private collected = false

  constructor(scene: Phaser.Scene, x: number, y: number, market?: UnifiedMarket) {
    super(scene, x, y, 'coin')
    scene.add.existing(this)
    scene.physics.add.existing(this, true) // static

    this.marketData = market || null

    // Floating animation
    scene.tweens.add({
      targets: this,
      y: y - 10,
      duration: 800,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    })

    // Spin effect via tint cycling
    scene.time.addEvent({
      delay: 100,
      loop: true,
      callback: () => {
        if (!this.active) return
        const t = Date.now() / 300
        const brightness = 0.8 + Math.sin(t) * 0.2
        const color = Phaser.Display.Color.GetColor(
          Math.floor(255 * brightness),
          Math.floor(215 * brightness),
          0
        )
        this.setTint(color)
      }
    })

    if (market) {
      this.setupMarketDisplay(market)
      // Volume-based scale: higher volume market = bigger, more valuable coin
      const vol = market.volume || 0
      const scale = 0.8 + Math.min(0.8, vol / 500_000)
      this.setScale(scale)
    }

    this.setDepth(5)
  }

  private setupMarketDisplay(market: UnifiedMarket): void {
    const platformColor = PLATFORM_COLORS[market.platform] || 0xFFD700
    const probPct = Math.round(market.probability * 100)

    // Platform-colored ring
    this.setTint(platformColor)

    // Floating label
    this.label = this.scene.add.text(this.x, this.y - 28, `${probPct}%`, {
      fontSize: '9px',
      fontFamily: "'Press Start 2P', monospace",
      color: '#FFD700',
      stroke: '#000',
      strokeThickness: 3,
      shadow: { blur: 4, color: '#000', fill: true },
    }).setOrigin(0.5, 1).setDepth(6)

    // Probability bar
    this.probBar = this.scene.add.graphics().setDepth(6)
    this.drawProbBar(market.probability, platformColor)
  }

  private drawProbBar(prob: number, color: number): void {
    if (!this.probBar) return
    this.probBar.clear()
    const bw = 30, bh = 4
    const bx = this.x - bw / 2
    const by = this.y + 20

    this.probBar.fillStyle(0x333333)
    this.probBar.fillRect(bx, by, bw, bh)
    this.probBar.fillStyle(color)
    this.probBar.fillRect(bx, by, bw * prob, bh)
    this.probBar.lineStyle(1, 0xFFFFFF, 0.5)
    this.probBar.strokeRect(bx, by, bw, bh)
  }

  collect(): UnifiedMarket | null {
    if (this.collected) return null
    this.collected = true

    SoundManager.coin()

    // Pop animation
    this.scene.tweens.add({
      targets: this,
      y: this.y - 60,
      alpha: 0,
      scaleX: 1.5,
      scaleY: 1.5,
      duration: 400,
      ease: 'Power2',
      onComplete: () => {
        this.label?.destroy()
        this.probBar?.destroy()
        this.destroy()
      }
    })

    if (this.label) {
      this.scene.tweens.add({
        targets: this.label,
        y: this.label.y - 40,
        alpha: 0,
        duration: 500,
      })
    }

    if (this.probBar) {
      this.scene.tweens.add({
        targets: this.probBar,
        alpha: 0,
        duration: 300,
      })
    }

    // Particles
    const particles = this.scene.add.particles(this.x, this.y, 'particle_coin', {
      speed: { min: 50, max: 150 },
      angle: { min: 200, max: 340 },
      scale: { start: 1, end: 0 },
      lifespan: 500,
      quantity: 8,
      emitting: false,
    })
    particles.explode(8)
    this.scene.time.delayedCall(600, () => particles.destroy())

    return this.marketData
  }

  destroy(fromScene?: boolean): void {
    this.label?.destroy()
    this.probBar?.destroy()
    super.destroy(fromScene)
  }
}
