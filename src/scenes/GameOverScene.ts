import Phaser from 'phaser'
import { GAME_WIDTH, GAME_HEIGHT, WORLD_CONFIGS } from '../config'
import { SoundManager } from '../utils/SoundManager'

export class GameOverScene extends Phaser.Scene {
  private score = 0
  private worldIndex = 0

  constructor() {
    super({ key: 'GameOverScene' })
  }

  init(data: { score: number; worldIndex: number }): void {
    this.score = data.score || 0
    this.worldIndex = data.worldIndex || 0
  }

  create(): void {
    // Dark background
    const bg = this.add.graphics()
    bg.fillStyle(0x000000)
    bg.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT)

    // Animated red overlay
    const overlay = this.add.graphics()
    overlay.fillStyle(0xff0000, 0.1)
    overlay.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT)
    this.tweens.add({
      targets: overlay,
      alpha: { from: 0, to: 0.3 },
      duration: 500,
      yoyo: true,
      repeat: 3,
    })

    SoundManager.gameOver()

    // GAME OVER text with animation
    const gameOverText = this.add.text(GAME_WIDTH / 2, -80, 'GAME OVER', {
      fontSize: '36px', fontFamily: "'Press Start 2P', monospace",
      color: '#FF4444', stroke: '#000', strokeThickness: 6,
    }).setOrigin(0.5)

    this.tweens.add({
      targets: gameOverText,
      y: GAME_HEIGHT / 2 - 80,
      duration: 800,
      ease: 'Bounce.easeOut',
    })

    // Score display
    this.time.delayedCall(1000, () => {
      this.add.text(GAME_WIDTH / 2, GAME_HEIGHT / 2, `SCORE: ${this.score.toString().padStart(8, '0')}`, {
        fontSize: '14px', fontFamily: "'Press Start 2P', monospace",
        color: '#FFD700', stroke: '#000', strokeThickness: 3,
      }).setOrigin(0.5)

      // Market insight
      const platform = WORLD_CONFIGS[this.worldIndex]?.platform || 'polymarket'
      this.add.text(GAME_WIDTH / 2, GAME_HEIGHT / 2 + 50, `WORLD: ${WORLD_CONFIGS[this.worldIndex]?.name || 'UNKNOWN'}`, {
        fontSize: '9px', fontFamily: "'Press Start 2P', monospace", color: '#888',
      }).setOrigin(0.5)
    })

    // Buttons
    this.time.delayedCall(1500, () => {
      const tryAgain = this.add.text(GAME_WIDTH / 2, GAME_HEIGHT / 2 + 120, 'TRY AGAIN', {
        fontSize: '14px', fontFamily: "'Press Start 2P', monospace",
        color: '#FFD700', stroke: '#000', strokeThickness: 3,
        backgroundColor: '#00000099', padding: { x: 16, y: 8 },
      }).setOrigin(0.5).setInteractive({ useHandCursor: true })

      tryAgain.on('pointerover', () => tryAgain.setColor('#FF9800'))
      tryAgain.on('pointerout', () => tryAgain.setColor('#FFD700'))
      tryAgain.on('pointerdown', () => {
        SoundManager.menuSelect()
        this.scene.start('GameScene', { worldIndex: this.worldIndex })
      })

      const menu = this.add.text(GAME_WIDTH / 2, GAME_HEIGHT / 2 + 170, 'MAIN MENU', {
        fontSize: '10px', fontFamily: "'Press Start 2P', monospace", color: '#aaa',
        backgroundColor: '#00000066', padding: { x: 12, y: 6 },
      }).setOrigin(0.5).setInteractive({ useHandCursor: true })

      menu.on('pointerdown', () => {
        SoundManager.menuSelect()
        this.scene.start('MenuScene')
      })

      this.input.keyboard!.on('keydown-ENTER', () => {
        SoundManager.menuSelect()
        this.scene.start('GameScene', { worldIndex: this.worldIndex })
      })
      this.input.keyboard!.on('keydown-ESC', () => this.scene.start('MenuScene'))
    })

    // Blink hint
    this.time.delayedCall(2500, () => {
      const hint = this.add.text(GAME_WIDTH / 2, GAME_HEIGHT - 40, 'PRESS ENTER TO RETRY', {
        fontSize: '8px', fontFamily: "'Press Start 2P', monospace", color: '#666',
      }).setOrigin(0.5)
      this.tweens.add({
        targets: hint,
        alpha: { from: 1, to: 0 },
        duration: 700,
        yoyo: true,
        repeat: -1,
      })
    })
  }
}
