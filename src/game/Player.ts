import Phaser from 'phaser'
import { PLAYER_SPEED, PLAYER_JUMP, GRAVITY } from '../config'
import { SoundManager } from '../utils/SoundManager'

export type PlayerSize = 'small' | 'big' | 'powered'

export class Player extends Phaser.Physics.Arcade.Sprite {
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys
  private wasd!: { up: Phaser.Input.Keyboard.Key; left: Phaser.Input.Keyboard.Key; right: Phaser.Input.Keyboard.Key; down: Phaser.Input.Keyboard.Key }
  private jumpKey!: Phaser.Input.Keyboard.Key
  public playerSize: PlayerSize = 'small'
  private isInvincible = false
  private invincibleTimer = 0
  private isSliding = false
  private jumpCount = 0
  private maxJumps = 1
  public hasStar = false
  public hasFlower = false
  public speedBoostMultiplier = 1
  private starTimer: Phaser.Time.TimerEvent | null = null
  private speedBoostTimer: Phaser.Time.TimerEvent | null = null

  // Mobile touch controls
  public touchLeft = false
  public touchRight = false
  public touchJump = false

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, 'player')
    scene.add.existing(this)
    scene.physics.add.existing(this)

    const body = this.body as Phaser.Physics.Arcade.Body
    body.setGravityY(GRAVITY * 0.3)
    body.setMaxVelocityY(900)
    body.setMaxVelocityX(PLAYER_SPEED * 2)
    body.setSize(24, 44)
    body.setOffset(4, 2)

    this.setOrigin(0.5, 1)
    this.setDepth(10)

    this.cursors = scene.input.keyboard!.createCursorKeys()
    this.wasd = {
      up: scene.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.W),
      left: scene.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.A),
      right: scene.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.D),
      down: scene.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.S),
    }
    this.jumpKey = scene.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE)

    this.createAnimations()
  }

  private createAnimations(): void {
    // All animations use the same 'player' texture (no sprite sheets)
    // Just use tint changes for visual feedback
    if (!this.scene.anims.exists('player_idle')) {
      this.scene.anims.create({
        key: 'player_idle',
        frames: [{ key: 'player' }],
        frameRate: 1,
        repeat: -1,
      })
    }
  }

  update(delta: number): void {
    const body = this.body as Phaser.Physics.Arcade.Body
    const onGround = body.blocked.down

    if (onGround) this.jumpCount = 0

    // Horizontal movement
    const goLeft = this.cursors.left.isDown || this.wasd.left.isDown || this.touchLeft
    const goRight = this.cursors.right.isDown || this.wasd.right.isDown || this.touchRight
    const goDown = this.cursors.down.isDown || this.wasd.down.isDown

    const speed = (this.cursors.shift?.isDown ? PLAYER_SPEED * 1.5 : PLAYER_SPEED) * this.speedBoostMultiplier

    if (goLeft) {
      body.setVelocityX(-speed)
      this.setFlipX(true)
    } else if (goRight) {
      body.setVelocityX(speed)
      this.setFlipX(false)
    } else {
      // Instant stop on ground, quick stop in air
      if (onGround) {
        body.setVelocityX(0)
      } else {
        body.setVelocityX(body.velocity.x * 0.85)
        if (Math.abs(body.velocity.x) < 15) body.setVelocityX(0)
      }
    }

    // Duck/slide
    this.isSliding = goDown && onGround
    if (this.isSliding) {
      body.setSize(24, 24)
      body.setOffset(4, 22)
      this.setScale(1, 0.6)
    } else {
      body.setSize(24, 44)
      body.setOffset(4, 2)
      this.setScale(1, 1)
    }

    // Jump
    const jumpPressed = Phaser.Input.Keyboard.JustDown(this.cursors.up)
      || Phaser.Input.Keyboard.JustDown(this.wasd.up)
      || Phaser.Input.Keyboard.JustDown(this.jumpKey)
      || this.touchJump

    if (jumpPressed && this.jumpCount < this.maxJumps) {
      body.setVelocityY(PLAYER_JUMP)
      this.jumpCount++
      SoundManager.jump()
      // Visual feedback
      this.scene.tweens.add({
        targets: this,
        scaleX: 1.2,
        scaleY: 0.8,
        duration: 80,
        yoyo: true,
      })
      this.touchJump = false
    }

    // Visual feedback: tint based on state
    if (this.hasStar) {
      // Rainbow effect
      const hue = (Date.now() / 5) % 360
      const color = Phaser.Display.Color.HSLToColor(hue / 360, 1, 0.6)
      this.setTint(color.color)
    } else if (this.hasFlower) {
      this.setTint(0xffcc44)
    } else if (this.isInvincible) {
      this.setTint(this.invincibleTimer % 200 < 100 ? 0xff4444 : 0xFFFFFF)
    } else {
      this.clearTint()
    }

    // Invincibility timer
    if (this.isInvincible) {
      this.invincibleTimer += delta
      if (this.invincibleTimer > 2000) {
        this.isInvincible = false
        this.invincibleTimer = 0
      }
    }

    // Star timer
    if (this.hasStar) {
      // Handled by timer event
    }
  }

  grow(): void {
    if (this.playerSize === 'small') {
      this.playerSize = 'big'
      SoundManager.powerUp()
      this.scene.tweens.add({
        targets: this,
        scaleX: 1.3,
        scaleY: 1.3,
        duration: 100,
        yoyo: true,
        repeat: 2,
      })
    }
  }

  gainFlower(): void {
    this.playerSize = 'powered'
    this.hasFlower = true
    SoundManager.powerUp()
  }

  gainStar(): void {
    this.hasStar = true
    SoundManager.starPowerUp()
    if (this.starTimer) this.starTimer.destroy()
    this.starTimer = this.scene.time.delayedCall(8000, () => {
      this.hasStar = false
      this.clearTint()
    })
  }

  boostSpeed(duration: number): void {
    this.speedBoostMultiplier = 1.6
    if (this.speedBoostTimer) this.speedBoostTimer.destroy()
    this.speedBoostTimer = this.scene.time.delayedCall(duration, () => {
      this.speedBoostMultiplier = 1
    })
  }

  getHit(): boolean {
    if (this.hasStar || this.isInvincible) return false

    if (this.playerSize !== 'small') {
      this.playerSize = 'small'
      this.hasFlower = false
      this.isInvincible = true
      this.invincibleTimer = 0
      SoundManager.playerDie()
      return false // Survived
    }

    return true // Dead
  }

  respawn(x: number, y: number): void {
    this.setPosition(x, y)
    const body = this.body as Phaser.Physics.Arcade.Body
    body.setVelocity(0, 0)
    this.playerSize = 'small'
    this.isInvincible = true
    this.invincibleTimer = 0
    this.hasStar = false
    this.hasFlower = false
    this.clearTint()
  }
}
