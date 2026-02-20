import Phaser from 'phaser'
import { autoConnect } from './services/WalletService'
import { PreloadScene } from './scenes/PreloadScene'
import { MenuScene } from './scenes/MenuScene'
import { WorldSelectScene } from './scenes/WorldSelectScene'
import { GameScene } from './scenes/GameScene'
import { LevelCompleteScene } from './scenes/LevelCompleteScene'
import { GameOverScene } from './scenes/GameOverScene'
import { LeaderboardScene } from './scenes/LeaderboardScene'
import { GAME_WIDTH, GAME_HEIGHT } from './config'

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'game-container',
  backgroundColor: '#000000',
  pixelArt: true,
  antialias: false,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: GAME_WIDTH,
    height: GAME_HEIGHT,
  },
  physics: {
    default: 'arcade',
    arcade: {
      gravity: { x: 0, y: 600 },
      debug: false,
    },
  },
  scene: [
    PreloadScene,
    MenuScene,
    WorldSelectScene,
    GameScene,
    LevelCompleteScene,
    GameOverScene,
    LeaderboardScene,
  ],
  render: {
    pixelArt: true,
    antialias: false,
    roundPixels: true,
  },
}

// Unlock Web Audio API on first interaction (required by browsers)
const unlockAudio = () => {
  const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext
  if (AudioContextClass) {
    const ctx = new AudioContextClass()
    if (ctx.state === 'suspended') ctx.resume()
    ctx.close()
  }
}
document.addEventListener('click', unlockAudio, { once: true })
document.addEventListener('touchstart', unlockAudio, { once: true })
document.addEventListener('keydown', unlockAudio, { once: true })

const game = new Phaser.Game(config)

// Auto-reconnect wallet if previously authorized
autoConnect()

// Debug access in dev
if (import.meta.env.DEV) {
  ;(window as any).__game = game
}
