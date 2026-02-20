import type { UnifiedMarket, Platform } from '../types'
import { TILE_SIZE, GAME_HEIGHT } from '../config'

export interface LevelData {
  grounds: { x: number; y: number; width: number }[]
  platforms: { x: number; y: number; width: number }[]
  coins: { x: number; y: number; marketIndex: number }[]
  enemies: { x: number; y: number; type: 'goomba' | 'koopa' | 'spike'; marketIndex: number; patrolLeft?: number; patrolRight?: number }[]
  powerUps: { x: number; y: number; type: 'mushroom' | 'flower' | 'star'; marketIndex: number }[]
  questionBlocks: { x: number; y: number; powerUpType: 'mushroom' | 'flower' | 'star' }[]
  spikes: { x: number; y: number }[]
  levelWidth: number
}

export class LevelGenerator {
  private markets: UnifiedMarket[]
  private platform: Platform
  private seed: number

  constructor(markets: UnifiedMarket[], platform: Platform) {
    this.markets = markets
    this.platform = platform
    this.seed = Date.now()
  }

  private rng(): number {
    this.seed = (this.seed * 1664525 + 1013904223) & 0xffffffff
    return (this.seed >>> 0) / 0xffffffff
  }

  private market(idx: number): UnifiedMarket | undefined {
    return this.markets[idx % Math.max(this.markets.length, 1)]
  }

  /**
   * Physics constants (must match Player.ts / main.ts):
   *   jumpVelocity = 520 px/s
   *   totalGravity  = 1000 px/s² (world 600 + body 400)
   *   maxJumpHeight = 520² / (2×1000) ≈ 135px ≈ 4 tiles
   *
   * Staircase constraint (safe):
   *   Each step height = 3 tiles (96px) — well under max jump
   *   Horizontal gap   = 1-2 tiles between platforms
   */
  generate(worldIndex = 0, levelNumber = 1): LevelData {
    const groundY   = GAME_HEIGHT - TILE_SIZE       // 508
    const difficulty = Math.min(1, (worldIndex * 3 + levelNumber - 1) / 8) // 0..1
    const SECTION_W  = 800
    const sections   = 5 + levelNumber              // 6, 7, 8 sections per level
    const levelWidth = SECTION_W * sections + 600

    const data: LevelData = {
      grounds: [], platforms: [], coins: [],
      enemies: [], powerUps: [], questionBlocks: [],
      spikes: [], levelWidth,
    }

    let mIdx = 0 // market index

    // ── Safe start zone ──────────────────────────────────────────────
    data.grounds.push({ x: 0, y: groundY, width: 320 })

    for (let s = 0; s < sections; s++) {
      const sx = 320 + s * SECTION_W
      const isFirst = s === 0
      const isLast  = s === sections - 1

      // ── GROUND SECTION ─────────────────────────────────────────────
      if (isFirst || isLast) {
        // Solid ground at start and end
        data.grounds.push({ x: sx, y: groundY, width: SECTION_W })
      } else {
        // Split ground with possible gap
        const hasGap = s >= 2 && this.rng() < 0.25 + difficulty * 0.35
        const preTiles = 5 + Math.floor(this.rng() * 7)
        const preW = TILE_SIZE * preTiles

        data.grounds.push({ x: sx, y: groundY, width: preW })

        if (hasGap) {
          // Gap width: 2-4 tiles (all jumpable: max jump distance ≈ 7 tiles)
          const gapTiles = 2 + Math.floor(this.rng() * (1 + Math.floor(difficulty * 2)))
          const gapW     = TILE_SIZE * gapTiles
          const postW    = SECTION_W - preW - gapW
          if (postW >= TILE_SIZE * 3) {
            data.grounds.push({ x: sx + preW + gapW, y: groundY, width: postW })
          }
        } else {
          data.grounds.push({ x: sx + preW, y: groundY, width: SECTION_W - preW })
        }
      }

      if (isLast) continue // no hazards on final goal section

      // ── STAIRCASE PLATFORMS ────────────────────────────────────────
      // Max steps based on difficulty: 1 (easy) → 3 (hard)
      const maxSteps  = 1 + Math.floor(difficulty * 2)
      const numSteps  = 1 + Math.floor(this.rng() * maxSteps)
      let platX = sx + 60 + Math.floor(this.rng() * 80)
      let prevEnd = platX

      for (let step = 0; step < numSteps; step++) {
        // Each step is 3 tiles (96px) higher than the one below — safe jump
        const py  = groundY - TILE_SIZE * (3 + step * 3)
        const pw  = TILE_SIZE * (3 + Math.floor(this.rng() * 3)) // 3-5 tiles wide

        // Horizontal gap from previous platform: 1-2 tiles (always jumpable)
        const gapTiles = step === 0 ? 0 : 1 + Math.floor(this.rng())
        platX = step === 0 ? prevEnd : prevEnd + gapTiles * TILE_SIZE

        if (platX + pw > sx + SECTION_W - 80) break

        data.platforms.push({ x: platX, y: py, width: pw })

        // Coins above platform (float 1.5 tiles above surface)
        const m    = this.market(mIdx)
        const prob = m?.probability ?? 0.5
        const coinN = step === numSteps - 1 ? 3 : 2
        for (let c = 0; c < coinN; c++) {
          data.coins.push({
            x: platX + TILE_SIZE * (0.5 + c),
            y: py - TILE_SIZE * 1.5,
            marketIndex: mIdx,
          })
        }

        // Question block at top step
        if (step === numSteps - 1 && this.rng() < 0.55) {
          const puType: 'mushroom' | 'flower' | 'star' =
            prob > 0.7 ? 'flower' : prob < 0.3 ? 'star' : 'mushroom'
          data.questionBlocks.push({
            x: platX + pw / 2,
            y: py - TILE_SIZE * 3,
            powerUpType: puType,
          })
        }

        // Enemy ON the platform (roaming with patrol bounds)
        if (step === numSteps - 1 && this.rng() < 0.4 + difficulty * 0.2 && pw >= TILE_SIZE * 4) {
          const m2 = this.market(mIdx)
          const unc = 1 - Math.abs((m2?.probability ?? 0.5) - 0.5) * 2
          const etype: 'goomba' | 'koopa' | 'spike' =
            unc > 0.7 && levelNumber >= 3 ? 'spike' :
            unc > 0.4 && levelNumber >= 2 ? 'koopa' : 'goomba'
          data.enemies.push({
            x: platX + pw / 2, y: py - TILE_SIZE, type: etype, marketIndex: mIdx,
            patrolLeft: platX + 16, patrolRight: platX + pw - 16,
          })
        }

        prevEnd = platX + pw
        mIdx++
      }

      // ── GROUND ENEMIES ─────────────────────────────────────────────
      const numGroundEnemies = 1 + Math.floor(difficulty * 2)
      for (let e = 0; e < numGroundEnemies; e++) {
        const ex = sx + 180 + Math.floor(e * (SECTION_W - 300) / numGroundEnemies)
        const m  = this.market(mIdx)
        const prob = m?.probability ?? 0.5
        const unc = 1 - Math.abs(prob - 0.5) * 2

        const etype: 'goomba' | 'koopa' | 'spike' =
          unc > 0.7 && levelNumber >= 3 ? 'spike' :
          unc > 0.5 && levelNumber >= 2 ? 'koopa' : 'goomba'

        data.enemies.push({ x: ex, y: groundY - TILE_SIZE, type: etype, marketIndex: mIdx })
        mIdx++
      }

      // ── GROUND COINS (row just above ground) ──────────────────────
      if (isFirst || this.rng() < 0.5) {
        const coinRowX = sx + TILE_SIZE * 2
        const coinRowN = 3 + Math.floor(this.rng() * 5)
        for (let c = 0; c < coinRowN; c++) {
          data.coins.push({
            x: coinRowX + c * TILE_SIZE,
            y: groundY - TILE_SIZE * 2,
            marketIndex: mIdx % Math.max(this.markets.length, 1),
          })
        }
      }

      // ── SPIKE TRAPS ON GROUND ──────────────────────────────────────
      const numSpikes = Math.floor(difficulty * 3 * this.rng())
      for (let sp = 0; sp < numSpikes; sp++) {
        const spX = sx + 300 + sp * (TILE_SIZE * 3)
        if (spX < sx + SECTION_W - 200) {
          data.spikes.push({ x: spX, y: groundY - TILE_SIZE / 2 })
        }
      }

      // ── POWER-UPS (occasional on ground level) ────────────────────
      if (this.rng() < 0.25) {
        const m  = this.market(mIdx)
        const prob = m?.probability ?? 0.5
        const puType: 'mushroom' | 'flower' | 'star' =
          prob > 0.75 ? 'flower' : prob < 0.25 ? 'star' : 'mushroom'
        data.powerUps.push({
          x: sx + SECTION_W / 2,
          y: groundY - TILE_SIZE * 3,
          type: puType,
          marketIndex: mIdx,
        })
      }
    }

    return data
  }
}
