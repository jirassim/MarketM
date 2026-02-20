import Phaser from 'phaser'
import type { UnifiedMarket } from '../types'
import { SoundManager } from '../utils/SoundManager'

export type EnemyType = 'goomba' | 'koopa' | 'spike'

export class Enemy extends Phaser.Physics.Arcade.Sprite {
  public enemyType: EnemyType
  public marketData: UnifiedMarket | null = null
  private baseSpeed: number
  private alive = true
  private direction = -1
  private labelText: Phaser.GameObjects.Text | null = null
  private patrolLeft: number | null = null
  private patrolRight: number | null = null

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    type: EnemyType = 'goomba',
    market?: UnifiedMarket,
    patrolLeft?: number,
    patrolRight?: number
  ) {
    super(scene, x, y, type)
    this.enemyType = type
    scene.add.existing(this)
    scene.physics.add.existing(this)

    this.marketData = market || null
    if (patrolLeft !== undefined) this.patrolLeft = patrolLeft
    if (patrolRight !== undefined) this.patrolRight = patrolRight

    const body = this.body as Phaser.Physics.Arcade.Body
    body.setGravityY(300)
    body.setCollideWorldBounds(false)

    // Speed based on market data
    if (market) {
      const prob = market.probability
      // Near 50% = uncertain = move slower
      const uncertainty = 1 - Math.abs(prob - 0.5) * 2
      this.baseSpeed = 60 + uncertainty * 80 // 60-140 px/s
    } else {
      this.baseSpeed = type === 'goomba' ? 80 : type === 'koopa' ? 100 : 120
    }

    body.setVelocityX(this.direction * this.baseSpeed)

    // High volatility enemy moves faster and jumps
    if (type === 'koopa' && market) {
      const vol = Math.min(market.volume, 1_000_000) / 1_000_000
      body.setGravityY(200 + vol * 400)
    }

    this.setDepth(8)
    this.setupLabel(market)
  }

  private setupLabel(market?: UnifiedMarket): void {
    if (!market) return

    const probPct = Math.round(market.probability * 100)
    const label = `${market.shortTitle || market.title.substring(0, 15)} ${probPct}%`

    this.labelText = this.scene.add.text(this.x, this.y - 40, label, {
      fontSize: '7px',
      fontFamily: "'Press Start 2P', monospace",
      color: '#ff4444',
      stroke: '#000',
      strokeThickness: 2,
      backgroundColor: '#00000088',
      padding: { x: 3, y: 2 },
    }).setOrigin(0.5, 1).setDepth(9)
  }

  update(): void {
    if (!this.alive) return

    const body = this.body as Phaser.Physics.Arcade.Body

    // Reverse at patrol bounds (platform edges) or walls
    const hitWall = body.blocked.left || body.blocked.right
    const hitLeftBound  = this.patrolLeft  !== null && this.x <= this.patrolLeft
    const hitRightBound = this.patrolRight !== null && this.x >= this.patrolRight

    if (hitWall || hitLeftBound || hitRightBound) {
      if (hitRightBound) this.direction = -1
      else if (hitLeftBound) this.direction = 1
      else this.direction *= -1
      body.setVelocityX(this.direction * this.baseSpeed)
      this.setFlipX(this.direction > 0)
    }

    // Check if at platform edge
    // (would need a more complex check in real code - skip for simplicity)

    // Koopa: occasional jump
    if (this.enemyType === 'koopa' && body.blocked.down && Math.random() < 0.002) {
      body.setVelocityY(-300 - Math.random() * 200)
    }

    // Spike: oscillate speed
    if (this.enemyType === 'spike') {
      const speedMod = 1 + Math.sin(Date.now() / 500) * 0.5
      body.setVelocityX(this.direction * this.baseSpeed * speedMod)
    }

    // Sync label position
    if (this.labelText) {
      this.labelText.setPosition(this.x, this.y - 36)
    }
  }

  stomp(): void {
    if (!this.alive) return
    this.alive = false
    SoundManager.enemyDie()

    const body = this.body as Phaser.Physics.Arcade.Body
    body.setVelocity(0, 0)
    body.setEnable(false)

    // Squish animation
    this.scene.tweens.add({
      targets: this,
      scaleX: 2,
      scaleY: 0.1,
      alpha: 0,
      duration: 300,
      ease: 'Power2',
      onComplete: () => {
        this.labelText?.destroy()
        this.destroy()
      }
    })

    // Particles
    const particles = this.scene.add.particles(this.x, this.y, 'particle_hit', {
      speed: { min: 50, max: 120 },
      angle: { min: 180, max: 360 },
      scale: { start: 1.5, end: 0 },
      lifespan: 400,
      quantity: 6,
      emitting: false,
    })
    particles.explode(6)
    this.scene.time.delayedCall(500, () => particles.destroy())
  }

  speedBoost(duration: number): void {
    if (!this.alive) return
    const body = this.body as Phaser.Physics.Arcade.Body
    body.setVelocityX(this.direction * this.baseSpeed * 2)
    this.scene.time.delayedCall(duration, () => {
      if (this.alive) body.setVelocityX(this.direction * this.baseSpeed)
    })
  }

  fireHit(): void {
    // Flower power hit
    this.stomp()
  }

  destroy(fromScene?: boolean): void {
    this.labelText?.destroy()
    super.destroy(fromScene)
  }
}
