import Phaser from 'phaser'
import type { UnifiedMarket } from '../types'
import { SoundManager } from '../utils/SoundManager'

export type PowerUpType = 'mushroom' | 'flower' | 'star'

export class PowerUp extends Phaser.Physics.Arcade.Sprite {
  public powerType: PowerUpType
  public marketData: UnifiedMarket | null = null
  private infoText: Phaser.GameObjects.Text | null = null
  private collected = false

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    type: PowerUpType = 'mushroom',
    market?: UnifiedMarket
  ) {
    super(scene, x, y, type)
    scene.add.existing(this)
    scene.physics.add.existing(this)

    this.powerType = type
    this.marketData = market || null

    const body = this.body as Phaser.Physics.Arcade.Body
    body.setGravityY(200)
    body.setCollideWorldBounds(false)

    // Slide out animation
    body.setVelocityX(type === 'star' ? 120 : 60)

    this.setDepth(9)

    // Pop in animation
    this.setScale(0)
    scene.tweens.add({
      targets: this,
      scaleX: 1,
      scaleY: 1,
      duration: 200,
      ease: 'Back.easeOut',
    })

    // Info label
    if (market) {
      this.infoText = scene.add.text(x, y - 35, this.getLabel(market), {
        fontSize: '7px',
        fontFamily: "'Press Start 2P', monospace",
        color: '#FFD700',
        stroke: '#000',
        strokeThickness: 2,
        backgroundColor: '#00000099',
        padding: { x: 3, y: 2 },
      }).setOrigin(0.5, 1).setDepth(10)
    }

    // Star bounces
    if (type === 'star') {
      scene.time.addEvent({
        delay: 400,
        repeat: 20,
        callback: () => {
          const b = this.body as Phaser.Physics.Arcade.Body
          if (b.blocked.down) b.setVelocityY(-280)
        }
      })
    }
  }

  private getLabel(market: UnifiedMarket): string {
    const typeLabels: Record<PowerUpType, string> = {
      mushroom: 'INSIGHT+',
      flower: 'DATA POWER',
      star: 'MARKET SURGE',
    }
    return `${typeLabels[this.powerType]}\n${Math.round(market.probability * 100)}% prob`
  }

  update(): void {
    if (this.infoText) {
      this.infoText.setPosition(this.x, this.y - 35)
    }
  }

  collect(): PowerUpType | null {
    if (this.collected) return null
    this.collected = true

    SoundManager.powerUp()

    this.scene.tweens.add({
      targets: this,
      y: this.y - 40,
      alpha: 0,
      scaleX: 1.5,
      scaleY: 1.5,
      duration: 300,
      onComplete: () => {
        this.infoText?.destroy()
        this.destroy()
      }
    })

    if (this.infoText) {
      this.scene.tweens.add({ targets: this.infoText, alpha: 0, y: this.infoText.y - 30, duration: 400 })
    }

    // Sparkle particles
    const particles = this.scene.add.particles(this.x, this.y, 'particle_star', {
      speed: { min: 80, max: 200 },
      angle: { min: 0, max: 360 },
      scale: { start: 1.5, end: 0 },
      lifespan: 600,
      quantity: 12,
      tint: this.powerType === 'star' ? 0xFFD700 : this.powerType === 'flower' ? 0xFF9800 : 0xFF3333,
      emitting: false,
    })
    particles.explode(12)
    this.scene.time.delayedCall(700, () => particles.destroy())

    return this.powerType
  }

  destroy(fromScene?: boolean): void {
    this.infoText?.destroy()
    super.destroy(fromScene)
  }
}
