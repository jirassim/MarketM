import Phaser from 'phaser'
import { GAME_WIDTH, GAME_HEIGHT, PLATFORM_TEXT_COLORS } from '../config'
import { SoundManager } from '../utils/SoundManager'
import { fetchLeaderboard, fetchPlayerHistory } from '../db/supabase'
import { getWalletState, connectWallet } from '../services/WalletService'
import type { LeaderboardEntry } from '../types'

export class LeaderboardScene extends Phaser.Scene {
  private entries: LeaderboardEntry[] = []
  private personalEntries: LeaderboardEntry[] = []
  private showingPersonal = false
  private entryContainer!: Phaser.GameObjects.Container

  constructor() {
    super({ key: 'LeaderboardScene' })
  }

  async create(): Promise<void> {
    this.createBackground()
    this.createTitle()

    const loadingText = this.add.text(GAME_WIDTH / 2, GAME_HEIGHT / 2, 'LOADING...', {
      fontSize: '12px', fontFamily: "'Press Start 2P', monospace", color: '#888',
    }).setOrigin(0.5)

    try {
      this.entries = await fetchLeaderboard(10)
    } catch {
      this.entries = []
    }

    // Pre-load personal history if wallet connected
    const wallet = getWalletState()
    if (wallet.connected && wallet.address) {
      try {
        this.personalEntries = await fetchPlayerHistory(wallet.address, 10)
      } catch { /* ignore */ }
    }

    loadingText.destroy()

    this.entryContainer = this.add.container(0, 0)
    this.createLeaderboard()
    this.createButtons()
  }

  private createBackground(): void {
    const bg = this.add.graphics()
    bg.fillGradientStyle(0x000428, 0x000428, 0x004e92, 0x004e92, 1)
    bg.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT)
  }

  private createTitle(): void {
    this.add.text(GAME_WIDTH / 2, 30, 'LEADERBOARD', {
      fontSize: '16px', fontFamily: "'Press Start 2P', monospace",
      color: '#FFD700', stroke: '#000', strokeThickness: 4,
    }).setOrigin(0.5)

    this.add.text(GAME_WIDTH / 2, 58, 'TOP PREDICTION MARKET EXPLORERS', {
      fontSize: '8px', fontFamily: "'Press Start 2P', monospace", color: '#5bf',
    }).setOrigin(0.5)

    // Wallet status in top-right
    const wallet = getWalletState()
    const walletBtn = this.add.text(GAME_WIDTH - 12, 10, '[ CONNECT WALLET ]', {
      fontSize: '6px', fontFamily: "'Press Start 2P', monospace",
      color: '#FFD700', backgroundColor: '#00000099', padding: { x: 5, y: 3 },
    }).setOrigin(1, 0).setInteractive({ useHandCursor: true })

    if (wallet.connected && wallet.shortAddress) {
      walletBtn.setText(`✓ ${wallet.shortAddress}`)
      walletBtn.setColor('#00ff88')
    }
    walletBtn.on('pointerdown', async () => {
      if (!wallet.connected) {
        await connectWallet()
        this.scene.restart()
      }
    })

    // Column headers
    const headers = ['RANK', 'PLAYER', 'SCORE', 'INSIGHT', 'PLATFORM']
    const xs = [50, 130, 420, 580, 720]
    headers.forEach((h, i) => {
      this.add.text(xs[i], 90, h, {
        fontSize: '7px', fontFamily: "'Press Start 2P', monospace", color: '#aaa',
      })
    })

    const divider = this.add.graphics()
    divider.lineStyle(1, 0x333333)
    divider.lineBetween(20, 106, GAME_WIDTH - 20, 106)
  }

  private createLeaderboard(): void {
    this.entryContainer.removeAll(true)
    const entries = this.showingPersonal ? this.personalEntries : this.entries
    const rankColors = ['#FFD700', '#C0C0C0', '#CD7F32']

    // Section header
    const headerLabel = this.showingPersonal ? 'MY SCORES' : 'GLOBAL RANKING'
    const hdr = this.add.text(GAME_WIDTH / 2, 78, headerLabel, {
      fontSize: '7px', fontFamily: "'Press Start 2P', monospace",
      color: this.showingPersonal ? '#00ff88' : '#aaa',
    }).setOrigin(0.5)
    this.entryContainer.add(hdr)

    if (entries.length === 0) {
      const msg = this.showingPersonal
        ? 'NO PERSONAL SCORES YET\nPLAY A LEVEL FIRST!'
        : 'NO SCORES YET  BE THE FIRST!'
      const t = this.add.text(GAME_WIDTH / 2, GAME_HEIGHT / 2 + 20, msg, {
        fontSize: '10px', fontFamily: "'Press Start 2P', monospace",
        color: '#888', align: 'center',
      }).setOrigin(0.5)
      this.entryContainer.add(t)
      return
    }

    entries.forEach((entry, i) => {
      const y = 110 + i * 36
      const isTop3 = i < 3 && !this.showingPersonal

      const rowBg = this.add.graphics()
      rowBg.fillStyle(i % 2 === 0 ? 0x111111 : 0x0a0a0a, isTop3 ? 0.8 : 0.5)
      rowBg.fillRect(20, y - 4, GAME_WIDTH - 40, 30)
      if (isTop3) {
        rowBg.lineStyle(1, parseInt((rankColors[i] || '#555').replace('#', '0x')), 0.5)
        rowBg.strokeRect(20, y - 4, GAME_WIDTH - 40, 30)
      }
      this.entryContainer.add(rowBg)

      const t1 = this.add.text(50, y + 7, i < 3 && !this.showingPersonal ? ['🥇', '🥈', '🥉'][i] : `#${i + 1}`, {
        fontSize: isTop3 ? '13px' : '9px', fontFamily: "'Press Start 2P', monospace",
        color: rankColors[i] || '#888',
      }).setOrigin(0.5, 0.5)
      this.entryContainer.add(t1)

      const t2 = this.add.text(130, y + 7, entry.username.substring(0, 16), {
        fontSize: '8px', fontFamily: "'Press Start 2P', monospace",
        color: isTop3 ? '#FFD700' : '#ddd',
      }).setOrigin(0, 0.5)
      this.entryContainer.add(t2)

      const t3 = this.add.text(570, y + 7, entry.score.toString().padStart(8, '0'), {
        fontSize: '9px', fontFamily: "'Press Start 2P', monospace", color: '#FFD700',
      }).setOrigin(1, 0.5)
      this.entryContainer.add(t3)

      const t4 = this.add.text(640, y + 7, entry.insight_score.toString(), {
        fontSize: '8px', fontFamily: "'Press Start 2P', monospace", color: '#5bf',
      }).setOrigin(0.5, 0.5)
      this.entryContainer.add(t4)

      const pColor = PLATFORM_TEXT_COLORS[entry.platform] || '#888'
      const t5 = this.add.text(720, y + 7, entry.platform.substring(0, 5).toUpperCase(), {
        fontSize: '7px', fontFamily: "'Press Start 2P', monospace", color: pColor,
        backgroundColor: pColor + '33', padding: { x: 4, y: 2 },
      }).setOrigin(0, 0.5)
      this.entryContainer.add(t5)

      if (entry.created_at) {
        const date = new Date(entry.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
        const t6 = this.add.text(GAME_WIDTH - 30, y + 7, date, {
          fontSize: '6px', fontFamily: "'Press Start 2P', monospace", color: '#555',
        }).setOrigin(1, 0.5)
        this.entryContainer.add(t6)
      }
    })
  }

  private createButtons(): void {
    // "MY SCORES" toggle — only visible when wallet connected
    const wallet = getWalletState()
    if (wallet.connected && wallet.address) {
      const myBtn = this.add.text(GAME_WIDTH / 2 - 200, GAME_HEIGHT - 40, '[ MY SCORES ]', {
        fontSize: '9px', fontFamily: "'Press Start 2P', monospace",
        color: '#00ff88', backgroundColor: '#00000099', padding: { x: 10, y: 6 },
      }).setOrigin(0.5).setInteractive({ useHandCursor: true })

      myBtn.on('pointerover', () => myBtn.setAlpha(0.7))
      myBtn.on('pointerout', () => myBtn.setAlpha(1))
      myBtn.on('pointerdown', () => {
        this.showingPersonal = !this.showingPersonal
        myBtn.setText(this.showingPersonal ? '[ GLOBAL ]' : '[ MY SCORES ]')
        this.createLeaderboard()
      })
    }

    const backBtn = this.add.text(GAME_WIDTH / 2, GAME_HEIGHT - 40, '◀ BACK TO MENU', {
      fontSize: '10px', fontFamily: "'Press Start 2P', monospace",
      color: '#FFD700', stroke: '#000', strokeThickness: 2,
      backgroundColor: '#00000099', padding: { x: 12, y: 6 },
    }).setOrigin(0.5).setInteractive({ useHandCursor: true })

    backBtn.on('pointerover', () => backBtn.setColor('#FF9800'))
    backBtn.on('pointerout', () => backBtn.setColor('#FFD700'))
    backBtn.on('pointerdown', () => {
      SoundManager.menuSelect()
      this.scene.start('MenuScene')
    })

    const playBtn = this.add.text(GAME_WIDTH / 2 + 200, GAME_HEIGHT - 40, 'PLAY ▶', {
      fontSize: '10px', fontFamily: "'Press Start 2P', monospace",
      color: '#27ae60', stroke: '#000', strokeThickness: 2,
      backgroundColor: '#00000099', padding: { x: 12, y: 6 },
    }).setOrigin(0.5).setInteractive({ useHandCursor: true })

    playBtn.on('pointerdown', () => {
      SoundManager.menuSelect()
      this.scene.start('WorldSelectScene')
    })

    this.input.keyboard!.on('keydown-ESC', () => this.scene.start('MenuScene'))
    this.input.keyboard!.on('keydown-BACKSPACE', () => this.scene.start('MenuScene'))
    this.input.keyboard!.on('keydown-ENTER', () => this.scene.start('WorldSelectScene'))
  }
}
