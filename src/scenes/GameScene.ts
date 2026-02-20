import Phaser from 'phaser'
import { Player } from '../game/Player'
import { Coin } from '../game/Coin'
import { Enemy } from '../game/Enemy'
import { PowerUp, PowerUpType } from '../game/PowerUp'
import { LevelGenerator } from '../game/LevelGenerator'
import { HUD } from '../ui/HUD'
import { Ticker } from '../ui/Ticker'
import { GraphicsGenerator } from '../utils/GraphicsGenerator'
import { SoundManager } from '../utils/SoundManager'
import {
  getCachedMarkets, getRandomMarket, fetchAllMarkets, getAggregatedTrend
} from '../services/PredictionService'
import {
  GAME_WIDTH, GAME_HEIGHT, TILE_SIZE, WORLD_CONFIGS,
  SCORE_PER_COIN, SCORE_PER_DISTANCE, SCORE_MULTIPLIER_MULTI_PLATFORM,
  MAX_LIVES, PLATFORM_COLORS
} from '../config'
import type { GameState, UnifiedMarket, Platform } from '../types'

export class GameScene extends Phaser.Scene {
  private player!: Player
  private grounds!: Phaser.Physics.Arcade.StaticGroup
  private platforms!: Phaser.Physics.Arcade.StaticGroup
  private coins!: Phaser.GameObjects.Group
  private enemies!: Phaser.Physics.Arcade.Group
  private powerUps!: Phaser.Physics.Arcade.Group
  private questionBlocks!: Phaser.Physics.Arcade.StaticGroup
  private hud!: HUD
  private ticker!: Ticker

  private gameState!: GameState
  private worldIndex = 0
  private levelNumber = 1
  private levelWidth = 4800
  private levelComplete = false
  private spikeBodies!: Phaser.Physics.Arcade.StaticGroup
  private gamePaused = false
  private playerDying = false
  private predictionStreak = 0
  private lastStreakReset = 0
  private checkpointX = 120
  private checkpointY = 444 // GAME_HEIGHT(540) - TILE_SIZE(32)*3 — set properly in create()
  private lastCheckpointMilestone = 0
  private checkpointMarkers: Phaser.GameObjects.Graphics[] = []
  private hitBlocks = new Set<Phaser.Physics.Arcade.Image>()
  private marketEventCooldown = 0

  private bgLayers: Phaser.GameObjects.Image[] = []
  private bgm: NodeJS.Timeout | null = null
  private coinSpawnTimer = 0
  private coinSpawnInterval = 4000
  private distanceX = 0
  private startX = 0

  // Mobile controls
  private touchControls!: {
    left: Phaser.GameObjects.Rectangle
    right: Phaser.GameObjects.Rectangle
    jump: Phaser.GameObjects.Rectangle
  }

  constructor() {
    super({ key: 'GameScene' })
  }

  private carryState: Partial<GameState> | null = null

  init(data: { worldIndex?: number; levelNumber?: number; carryState?: Partial<GameState> }): void {
    this.worldIndex  = data.worldIndex  ?? this.registry.get('worldIndex')  ?? 0
    this.levelNumber = data.levelNumber ?? this.registry.get('levelNumber') ?? 1
    this.carryState  = data.carryState  ?? null
  }

  create(): void {
    this.hitBlocks.clear()
    this.levelComplete = false
    this.gamePaused = false
    this.playerDying = false
    this.predictionStreak = 0
    this.marketEventCooldown = 0
    this.coinSpawnTimer = 0
    this.distanceX = 0
    this.lastCheckpointMilestone = 0
    this.checkpointMarkers = []
    if (this.bgm) { clearInterval(this.bgm); this.bgm = null }
    const worldConfig = WORLD_CONFIGS[this.worldIndex]
    const platform = worldConfig.platform

    // Re-generate world-specific graphics
    const gen = new GraphicsGenerator(this)
    gen.updateWorldAssets(this.worldIndex)

    // Initial game state (carry lives/score from previous level if available)
    const carry = this.carryState
    this.gameState = {
      score:           carry?.score       ?? 0,
      insightScore:    carry?.insightScore ?? 0,
      coins:           0,
      platformCoins:   { polymarket: 0, kalshi: 0, opinion: 0 },
      lives:           carry?.lives       ?? MAX_LIVES,
      world:           this.worldIndex + 1,
      level:           this.levelNumber,
      collectedMarkets: [],
      currentPlatform: platform,
    }

    // World background
    this.createBackground(this.worldIndex)

    // Physics world bounds
    this.physics.world.setBounds(0, 0, this.levelWidth, GAME_HEIGHT)

    // Create level
    const markets = getCachedMarkets(platform)
    const allMarkets = markets.length > 0 ? markets : getCachedMarkets()
    const generator = new LevelGenerator(allMarkets, platform)
    const levelData = generator.generate(this.worldIndex, this.levelNumber)
    this.levelWidth = levelData.levelWidth

    // Adjust coin spawn rate based on total market volume (more volume = more coins)
    const totalVolume = allMarkets.reduce((sum, m) => sum + (m.volume || 0), 0)
    const volumeMultiplier = Math.max(0.4, Math.min(1.5, totalVolume / 1_000_000))
    this.coinSpawnInterval = Math.round(4000 / volumeMultiplier)

    this.createLevel(levelData, allMarkets)

    // Player
    this.player = new Player(this, 120, GAME_HEIGHT - TILE_SIZE * 3)
    this.cameras.main.setBounds(0, 0, this.levelWidth + 200, GAME_HEIGHT)
    this.cameras.main.startFollow(this.player, true, 0.1, 0.1)

    // HUD
    this.hud = new HUD(this)

    // Ticker
    this.ticker = new Ticker(this)
    const topMarkets = getCachedMarkets()
    this.ticker.setMarkets(topMarkets)

    // Collision
    this.setupCollisions()

    // Mobile controls
    if (this.sys.game.device.input.touch) {
      this.createTouchControls()
    }

    // Input
    this.setupGameInput()

    // Goal flag at end
    this.createGoalFlag()

    // Start BGM
    SoundManager.init()
    this.bgm = SoundManager.playBGM(this.worldIndex)

    this.startX = this.player.x
    this.checkpointX = this.player.x
    this.checkpointY = GAME_HEIGHT - TILE_SIZE * 3
    this.lastCheckpointMilestone = 0

    // Show level intro tutorial
    this.showLevelIntro(`${worldConfig.name}  STAGE ${this.worldIndex + 1}-${this.levelNumber}`, platform)

    // Periodically refresh market data
    this.time.addEvent({
      delay: 30000,
      loop: true,
      callback: () => {
        fetchAllMarkets().then(r => {
          this.ticker.setMarkets(r.markets)
        })
      }
    })
  }

  private createBackground(worldIndex: number): void {
    const bg = this.add.graphics().setScrollFactor(0)
    const worldCfg = WORLD_CONFIGS[worldIndex]
    bg.fillGradientStyle(
      worldCfg.bgColorTop, worldCfg.bgColorTop,
      worldCfg.bgColorBottom, worldCfg.bgColorBottom,
      1
    )
    bg.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT)

    // Parallax layers
    for (let i = 0; i < 3; i++) {
      const layer = this.add.image(GAME_WIDTH / 2 + i * 1000, GAME_HEIGHT / 2, 'bg_sky')
        .setScrollFactor(0.1 + i * 0.15, 0)
        .setAlpha(0.4 - i * 0.1)
      this.bgLayers.push(layer)
    }
  }

  private createLevel(levelData: ReturnType<LevelGenerator['generate']>, markets: UnifiedMarket[]): void {
    // Ground
    this.grounds = this.physics.add.staticGroup()
    for (const g of levelData.grounds) {
      const segCount = Math.floor(g.width / TILE_SIZE)
      for (let i = 0; i < segCount; i++) {
        const tile = this.physics.add.staticImage(g.x + i * TILE_SIZE + TILE_SIZE / 2, g.y + TILE_SIZE / 2, 'ground')
        this.grounds.add(tile)
      }
    }

    // Platforms
    this.platforms = this.physics.add.staticGroup()
    for (const p of levelData.platforms) {
      const segCount = Math.floor(p.width / TILE_SIZE)
      for (let i = 0; i < segCount; i++) {
        const tile = this.physics.add.staticImage(p.x + i * TILE_SIZE + TILE_SIZE / 2, p.y + TILE_SIZE / 2, 'platform')
        this.platforms.add(tile)
      }
    }

    // Question blocks
    this.questionBlocks = this.physics.add.staticGroup()
    for (const qb of levelData.questionBlocks) {
      const block = this.physics.add.staticImage(qb.x, qb.y, 'question_block')
      block.setData('powerUpType', qb.powerUpType)
      block.setData('hit', false)
      this.questionBlocks.add(block)
    }

    // Coins
    this.coins = this.add.group()
    for (const c of levelData.coins) {
      const market = markets[c.marketIndex % Math.max(markets.length, 1)]
      const coin = new Coin(this, c.x, c.y, market)
      this.coins.add(coin)
    }

    // Enemies
    this.enemies = this.physics.add.group()
    for (const e of levelData.enemies) {
      const market = markets[e.marketIndex % Math.max(markets.length, 1)]
      const enemy = new Enemy(this, e.x, e.y, e.type, market, e.patrolLeft, e.patrolRight)
      this.physics.add.collider(enemy, this.grounds)
      this.physics.add.collider(enemy, this.platforms)
      this.enemies.add(enemy)
    }

    // Spike traps (static, kill on touch)
    this.spikeBodies = this.physics.add.staticGroup()
    for (const sp of levelData.spikes) {
      // Visual spike (triangle graphics)
      const g = this.add.graphics()
      g.fillStyle(0xff4444, 1)
      for (let i = 0; i < 3; i++) {
        const bx = sp.x + i * 12 - 12
        g.fillTriangle(bx, sp.y + 12, bx + 6, sp.y - 6, bx + 12, sp.y + 12)
      }
      // Invisible physics zone for collision
      const zone = this.physics.add.staticImage(sp.x, sp.y, 'ground')
        .setAlpha(0)
        .setDisplaySize(36, 20)
      this.spikeBodies.add(zone)
    }

    // Power-ups
    this.powerUps = this.physics.add.group()
    for (const pu of levelData.powerUps) {
      const market = markets[pu.marketIndex % Math.max(markets.length, 1)]
      const powerUp = new PowerUp(this, pu.x, pu.y, pu.type, market)
      this.physics.add.collider(powerUp, this.grounds)
      this.physics.add.collider(powerUp, this.platforms)
      this.powerUps.add(powerUp)
    }
  }

  private setupCollisions(): void {
    // Player ↔ Ground/Platforms
    this.physics.add.collider(this.player, this.grounds)
    this.physics.add.collider(this.player, this.platforms)

    // Player ↔ Question blocks (from below)
    this.physics.add.collider(this.player, this.questionBlocks, (player, block) => {
      const b = block as Phaser.Physics.Arcade.Image
      const playerBody = (player as Player).body as Phaser.Physics.Arcade.Body
      if (playerBody.velocity.y < 0 && !this.hitBlocks.has(b)) {
        this.hitBlocks.add(b)
        b.setTint(0x888888)
        const puType = b.getData('powerUpType') as PowerUpType
        this.spawnPowerUp(b.x, b.y - 40, puType)
        SoundManager.powerUp()
        this.cameras.main.shake(100, 0.005)
      }
    })

    // Player ↔ Coins
    this.physics.add.overlap(
      this.player,
      this.coins,
      (player, coinObj) => {
        const coin = coinObj as Coin
        const market = coin.collect()
        if (market) this.onCoinCollect(market, coin.x, coin.y)
      }
    )

    // Player ↔ Enemies
    this.physics.add.overlap(
      this.player,
      this.enemies,
      (player, enemyObj) => {
        const p = player as Player
        const e = enemyObj as Enemy
        const playerBody = p.body as Phaser.Physics.Arcade.Body
        const enemyBody = e.body as Phaser.Physics.Arcade.Body

        if (p.hasStar) {
          // Star: kill everything (only score once per enemy)
          if (e.alive) {
            e.stomp()
            this.addScore(200)
          }
          return
        }

        if (playerBody.velocity.y > 0 && p.y < e.y && e.alive) {
          // Stomp enemy from above
          e.stomp()
          playerBody.setVelocityY(-300)
          this.addScore(100 + Math.floor(e.marketData?.probability ? e.marketData.probability * 200 : 100))
        } else if (!p.hasStar) {
          // Player gets hit
          const died = p.getHit()
          if (died) this.handlePlayerDeath()
        }
      }
    )

    // Player ↔ Spikes (instant death unless star power)
    this.physics.add.overlap(this.player, this.spikeBodies, () => {
      if (!this.player.hasStar) this.handlePlayerDeath()
    })

    // Player ↔ Power-ups
    this.physics.add.overlap(
      this.player,
      this.powerUps,
      (player, powerUpObj) => {
        const p = player as Player
        const pu = powerUpObj as PowerUp
        const type = pu.collect()
        if (type === null) return
        const market = pu.marketData

        switch (type) {
          case 'mushroom':
            p.grow()
            this.addScore(50)
            break
          case 'flower':
            p.gainFlower()
            this.addScore(200)
            break
          case 'star':
            p.gainStar()
            this.addScore(500)
            break
        }

        if (market) this.hud.showCoinCollect(market, p.x, p.y)
      }
    )
  }

  private spawnPowerUp(x: number, y: number, type: PowerUpType): void {
    const pu = new PowerUp(this, x, y, type)
    this.physics.add.collider(pu, this.grounds)
    this.physics.add.collider(pu, this.platforms)
    this.powerUps.add(pu)
  }

  private onCoinCollect(market: UnifiedMarket, x: number, y: number): void {
    this.gameState.coins++
    this.gameState.platformCoins[market.platform] = (this.gameState.platformCoins[market.platform] || 0) + 1
    this.gameState.collectedMarkets.push(market)

    // Insight score (multi-platform bonus)
    const platformCount = Object.values(this.gameState.platformCoins).filter(v => v > 0).length
    const multiplier = platformCount >= 2 ? SCORE_MULTIPLIER_MULTI_PLATFORM : 1
    this.gameState.insightScore += Math.floor(SCORE_PER_COIN * multiplier)

    this.addScore(SCORE_PER_COIN)
    SoundManager.insightCollect()

    // Show market info popup
    this.hud.showCoinCollect(market, x, y)

    // Prediction streak: consecutive high-confidence (>65%) coins earn bonus
    if (market.probability > 0.65) {
      this.predictionStreak++
      if (this.predictionStreak % 3 === 0) {
        const bonus = this.predictionStreak * 50
        this.addScore(bonus)
        this.showMarketEventBanner(`${this.predictionStreak}x STREAK! +${bonus}`, '#FFD700')
      }
    } else {
      this.predictionStreak = 0
    }

    // Trigger dynamic market event based on probability
    this.triggerMarketEvent(market)
  }

  private triggerMarketEvent(market: UnifiedMarket): void {
    const now = this.time.now
    if (now - this.marketEventCooldown < 5000) return
    this.marketEventCooldown = now

    const prob = market.probability
    if (prob > 0.75) {
      // HIGH CONFIDENCE market → player speed boost + coin shower
      this.showMarketEventBanner('MARKET SURGE! +SPEED', '#00ff88')
      this.player.boostSpeed(5000)
      this.spawnCoinShower()
    } else if (prob < 0.25) {
      // LOW CONFIDENCE market → screen shake + enemies faster
      this.showMarketEventBanner('MARKET CRASH! DANGER!', '#ff4444')
      this.cameras.main.shake(500, 0.015)
      this.cameras.main.flash(300, 100, 0, 0, false)
      this.enemies.getChildren().forEach(e => (e as Enemy).speedBoost(4000))
    } else if (prob >= 0.45 && prob <= 0.55) {
      // NEAR 50% — volatile/uncertain market
      this.showMarketEventBanner('VOLATILE MARKET!', '#FFD700')
      this.cameras.main.shake(400, 0.008)
    }
  }

  private showMarketEventBanner(text: string, color: string): void {
    const banner = this.add.text(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 80, text, {
      fontSize: '11px', fontFamily: "'Press Start 2P', monospace",
      color,
      stroke: '#000', strokeThickness: 4,
      backgroundColor: '#000000cc',
      padding: { x: 12, y: 6 },
    }).setOrigin(0.5).setScrollFactor(0).setDepth(300)

    this.tweens.add({
      targets: banner,
      y: banner.y - 40,
      alpha: 0,
      duration: 1800,
      delay: 600,
      onComplete: () => banner.destroy(),
    })
  }

  private spawnCoinShower(): void {
    const markets = getCachedMarkets(WORLD_CONFIGS[this.worldIndex].platform)
    if (markets.length === 0) return
    for (let i = 0; i < 5; i++) {
      this.time.delayedCall(i * 120, () => {
        const market = markets[Math.floor(Math.random() * markets.length)]
        const spawnX = this.player.x + (Math.random() - 0.5) * 240
        const spawnY = this.player.y - 80 - Math.random() * 60
        if (spawnX > 0 && spawnX < this.levelWidth - 100) {
          const coin = new Coin(this, spawnX, spawnY, market)
          this.coins.add(coin)
        }
      })
    }
  }

  private addScore(points: number): void {
    this.gameState.score += points

    // Score popup
    const text = this.add.text(this.player.x, this.player.y - 30, `+${points}`, {
      fontSize: '10px', fontFamily: "'Press Start 2P', monospace",
      color: '#FFD700', stroke: '#000', strokeThickness: 2,
    }).setDepth(201)

    this.tweens.add({
      targets: text,
      y: text.y - 40,
      alpha: 0,
      duration: 800,
      onComplete: () => text.destroy(),
    })
  }

  // Pit fall: lose 1 life, respawn at last checkpoint
  private handlePitFall(): void {
    if (this.playerDying || this.levelComplete) return
    this.playerDying = true
    this.gameState.lives--
    SoundManager.playerDie()

    if (this.gameState.lives <= 0) {
      this.time.delayedCall(1000, () => {
        if (this.bgm) clearInterval(this.bgm)
        this.scene.start('GameOverScene', { score: this.gameState.score, worldIndex: this.worldIndex })
      })
    } else {
      this.time.delayedCall(800, () => {
        this.player.respawn(this.checkpointX, this.checkpointY)
        this.cameras.main.pan(this.checkpointX, GAME_HEIGHT / 2, 400)
        this.playerDying = false
      })
    }
  }

  // Enemy hit: lose 1 life, respawn at checkpoint
  private handlePlayerDeath(): void {
    if (this.playerDying || this.levelComplete) return
    this.playerDying = true
    this.gameState.lives--
    SoundManager.playerDie()

    if (this.gameState.lives <= 0) {
      this.time.delayedCall(1000, () => {
        if (this.bgm) clearInterval(this.bgm)
        this.scene.start('GameOverScene', { score: this.gameState.score, worldIndex: this.worldIndex })
      })
    } else {
      this.time.delayedCall(1200, () => {
        this.player.respawn(this.checkpointX, this.checkpointY)
        this.cameras.main.pan(this.checkpointX, GAME_HEIGHT / 2, 400)
        this.playerDying = false
      })
    }
  }

  // Flash a brief "CHECKPOINT!" popup
  private showCheckpointSaved(): void {
    const txt = this.add.text(this.checkpointX, this.checkpointY - 50, '✦ CHECKPOINT', {
      fontSize: '8px', fontFamily: "'Press Start 2P', monospace",
      color: '#00ff88', stroke: '#000', strokeThickness: 3,
    }).setOrigin(0.5).setDepth(100)

    // Small green flag marker
    const flag = this.add.graphics()
    flag.fillStyle(0x00ff88, 0.8)
    flag.fillRect(this.checkpointX - 3, this.checkpointY - 80, 4, 28)
    flag.fillTriangle(
      this.checkpointX + 1, this.checkpointY - 80,
      this.checkpointX + 18, this.checkpointY - 72,
      this.checkpointX + 1, this.checkpointY - 64
    )
    flag.setDepth(5)
    this.checkpointMarkers.push(flag)

    this.tweens.add({
      targets: txt,
      y: txt.y - 30,
      alpha: 0,
      duration: 1200,
      onComplete: () => txt.destroy(),
    })
  }

  private showLevelIntro(worldName: string, platform: Platform): void {
    const markets = getCachedMarkets(platform)
    const topMarket = markets[0]
    const platformColors: Record<string, string> = { polymarket: '#3498db', kalshi: '#e74c3c', opinion: '#9b59b6' }
    const color = platformColors[platform] || '#FFD700'

    const overlay = this.add.container(0, 0).setScrollFactor(0).setDepth(400)

    const bg = this.add.graphics().setScrollFactor(0).setDepth(400)
    bg.fillStyle(0x000000, 0.8)
    bg.fillRoundedRect(GAME_WIDTH / 2 - 220, GAME_HEIGHT / 2 - 80, 440, 160, 8)
    bg.lineStyle(2, parseInt(color.replace('#', '0x')))
    bg.strokeRoundedRect(GAME_WIDTH / 2 - 220, GAME_HEIGHT / 2 - 80, 440, 160, 8)
    overlay.add(bg)

    overlay.add(this.add.text(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 62, worldName, {
      fontSize: '10px', fontFamily: "'Press Start 2P', monospace", color,
    }).setOrigin(0.5).setScrollFactor(0).setDepth(401))

    const topLine = topMarket
      ? `TOP MARKET: ${topMarket.shortTitle} — ${Math.round(topMarket.probability * 100)}% YES`
      : `REAL PREDICTION MARKET DATA LOADED`
    overlay.add(this.add.text(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 38, topLine, {
      fontSize: '6px', fontFamily: "'Press Start 2P', monospace", color: '#FFD700',
      wordWrap: { width: 400 }, align: 'center',
    }).setOrigin(0.5).setScrollFactor(0).setDepth(401))

    overlay.add(this.add.text(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 10,
      '>75% prob = SURGE  <25% = CRASH  45-55% = VOLATILE', {
      fontSize: '5px', fontFamily: "'Press Start 2P', monospace", color: '#aaa',
    }).setOrigin(0.5).setScrollFactor(0).setDepth(401))

    overlay.add(this.add.text(GAME_WIDTH / 2, GAME_HEIGHT / 2 + 14,
      'COLLECT COINS TO LEARN MARKET INSIGHTS', {
      fontSize: '6px', fontFamily: "'Press Start 2P', monospace", color: '#5bf',
    }).setOrigin(0.5).setScrollFactor(0).setDepth(401))

    overlay.add(this.add.text(GAME_WIDTH / 2, GAME_HEIGHT / 2 + 38,
      'PRESS M FOR MARKET INTELLIGENCE', {
      fontSize: '6px', fontFamily: "'Press Start 2P', monospace", color: '#888',
    }).setOrigin(0.5).setScrollFactor(0).setDepth(401))

    this.tweens.add({
      targets: overlay,
      alpha: 0,
      duration: 600,
      delay: 3500,
      onComplete: () => overlay.destroy(),
    })
  }

  private createGoalFlag(): void {
    const flagX = this.levelWidth - 200
    const flagY = GAME_HEIGHT - TILE_SIZE

    // Pole
    const pole = this.add.graphics()
    pole.fillStyle(0xFFD700)
    pole.fillRect(flagX, flagY - 200, 8, 200)

    // Flag
    const flag = this.add.graphics()
    flag.fillStyle(WORLD_CONFIGS[this.worldIndex].accentColor)
    flag.fillRect(flagX + 8, flagY - 200, 40, 30)
    flag.fillStyle(0xFFFFFF)
    flag.fillRect(flagX + 10, flagY - 198, 36, 4)

    // Goal zone trigger
    const goalZone = this.add.zone(flagX, GAME_HEIGHT - TILE_SIZE * 2, 60, GAME_HEIGHT)
    this.physics.world.enable(goalZone)
    this.physics.add.overlap(this.player, goalZone, () => {
      if (!this.levelComplete) this.onLevelComplete()
    })

    // Waving flag animation
    this.tweens.add({
      targets: flag,
      scaleX: 0.8,
      duration: 400,
      yoyo: true,
      repeat: -1,
    })
  }

  private onLevelComplete(): void {
    this.levelComplete = true
    if (this.bgm) clearInterval(this.bgm)
    SoundManager.levelComplete()

    this.cameras.main.shake(200, 0.01)
    this.time.delayedCall(1500, () => {
      this.scene.start('LevelCompleteScene', {
        gameState: this.gameState,
        worldIndex: this.worldIndex,
        levelNumber: this.levelNumber,
      })
    })
  }

  private createTouchControls(): void {
    const btnAlpha = 0.4
    const y = GAME_HEIGHT - 60

    // Left button
    const left = this.add.rectangle(50, y, 80, 80, 0xFFFFFF, btnAlpha)
      .setScrollFactor(0).setDepth(500).setInteractive()
    left.on('pointerdown', () => { this.player.touchLeft = true })
    left.on('pointerup', () => { this.player.touchLeft = false })
    left.on('pointerout', () => { this.player.touchLeft = false })
    this.add.text(50, y, '◀', { fontSize: '20px', color: '#fff' }).setOrigin(0.5).setScrollFactor(0).setDepth(501)

    // Right button
    const right = this.add.rectangle(140, y, 80, 80, 0xFFFFFF, btnAlpha)
      .setScrollFactor(0).setDepth(500).setInteractive()
    right.on('pointerdown', () => { this.player.touchRight = true })
    right.on('pointerup', () => { this.player.touchRight = false })
    right.on('pointerout', () => { this.player.touchRight = false })
    this.add.text(140, y, '▶', { fontSize: '20px', color: '#fff' }).setOrigin(0.5).setScrollFactor(0).setDepth(501)

    // Jump button
    const jump = this.add.rectangle(GAME_WIDTH - 60, y, 80, 80, 0xFFD700, btnAlpha)
      .setScrollFactor(0).setDepth(500).setInteractive()
    jump.on('pointerdown', () => { this.player.touchJump = true })
    jump.on('pointerup', () => { this.player.touchJump = false })
    this.add.text(GAME_WIDTH - 60, y, '▲', { fontSize: '20px', color: '#fff' }).setOrigin(0.5).setScrollFactor(0).setDepth(501)

    this.touchControls = { left, right, jump }
  }

  private setupGameInput(): void {
    // Pause
    this.input.keyboard!.on('keydown-P', () => {
      this.gamePaused = !this.gamePaused
      this.physics.world.isPaused = this.gamePaused
      if (this.gamePaused) {
        this.add.text(GAME_WIDTH / 2, GAME_HEIGHT / 2, 'PAUSED', {
          fontSize: '24px', fontFamily: "'Press Start 2P', monospace",
          color: '#FFD700', stroke: '#000', strokeThickness: 4,
        }).setOrigin(0.5).setScrollFactor(0).setDepth(999).setName('pause_text')
      } else {
        this.children.getByName('pause_text')?.destroy()
      }
    })

    // M = market intelligence panel
    this.input.keyboard!.on('keydown-M', () => {
      const allMarkets = getCachedMarkets()
      this.hud.showMarketIntel(allMarkets)
      this.gamePaused = this.hud.isIntelOpen
      this.physics.world.isPaused = this.gamePaused
    })

    // ESC = back to menu
    this.input.keyboard!.on('keydown-ESC', () => {
      if (this.bgm) clearInterval(this.bgm)
      this.scene.start('WorldSelectScene')
    })
  }

  update(time: number, delta: number): void {
    if (this.gamePaused || this.levelComplete) return

    this.player.update(delta)

    // Update enemies
    this.enemies.getChildren().forEach(e => (e as Enemy).update())

    // Update power-ups
    this.powerUps.getChildren().forEach(pu => (pu as PowerUp).update())

    // Score by distance
    const traveled = Math.max(0, this.player.x - this.startX)
    this.gameState.score = Math.max(this.gameState.score, Math.floor(traveled * SCORE_PER_DISTANCE))

    // HUD update
    this.hud.update(this.gameState)

    // Ticker update
    this.ticker.update(delta)

    // Spawn new coins periodically as player moves
    this.coinSpawnTimer += delta
    if (this.coinSpawnTimer > this.coinSpawnInterval) {
      this.coinSpawnTimer = 0
      this.spawnDynamicCoin()
    }

    // Update checkpoint every 600px of forward progress (only when on ground)
    const progress = this.player.x - this.startX
    const onGround = (this.player.body as Phaser.Physics.Arcade.Body).blocked.down
    if (progress > this.lastCheckpointMilestone + 600 && onGround) {
      this.lastCheckpointMilestone = progress
      this.checkpointX = Math.round(this.player.x)
      this.checkpointY = GAME_HEIGHT - TILE_SIZE * 3 // always respawn at safe ground height
      this.showCheckpointSaved()
    }

    // Pit fall — respawn at checkpoint, NO life loss
    if (this.player.y > GAME_HEIGHT + 100) {
      this.handlePitFall()
    }

    // Win condition: player reaches end
    if (this.player.x > this.levelWidth - 100 && !this.levelComplete) {
      this.onLevelComplete()
    }
  }

  private async spawnDynamicCoin(): Promise<void> {
    const market = await getRandomMarket(WORLD_CONFIGS[this.worldIndex].platform)
    if (!market) return

    const spawnX = this.player.x + GAME_WIDTH / 2 + Math.random() * 200
    const spawnY = GAME_HEIGHT - TILE_SIZE * (3 + Math.random() * 5)

    if (spawnX < this.levelWidth - 200) {
      const coin = new Coin(this, spawnX, spawnY, market)
      this.coins.add(coin)
    }
  }

  shutdown(): void {
    if (this.bgm) clearInterval(this.bgm)
    this.ticker?.destroy()
  }
}
