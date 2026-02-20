/**
 * Generates all game sprites procedurally using Phaser's Graphics API.
 * No external sprite files needed – works offline and keeps bundle small.
 */
import Phaser from 'phaser'

export class GraphicsGenerator {
  private scene: Phaser.Scene

  constructor(scene: Phaser.Scene) {
    this.scene = scene
  }

  /** Generate all textures needed by the game */
  generateAll(worldIndex = 0): void {
    this.generatePlayer()
    this.generateCoin()
    this.generateEnemyGoomba(worldIndex)
    this.generateEnemyKoopa(worldIndex)
    this.generateEnemySpike(worldIndex)
    this.generatePowerUpMushroom()
    this.generatePowerUpFlower()
    this.generatePowerUpStar()
    this.generateTiles(worldIndex)
    this.generateParticles()
    this.generateBackground(worldIndex)
    this.generateHUDElements()
    this.generateQuestionBlock()
    this.generateBrickBlock()
  }

  private rt(key: string, w: number, h: number): Phaser.GameObjects.RenderTexture {
    if (this.scene.textures.exists(key)) this.scene.textures.remove(key)
    return this.scene.add.renderTexture(0, 0, w, h)
  }

  private finalize(rt: Phaser.GameObjects.RenderTexture, key: string): void {
    rt.saveTexture(key)
    rt.destroy()
  }

  generatePlayer(): void {
    const w = 32, h = 48
    const rt = this.rt('player', w, h)
    const g = this.scene.add.graphics()

    // Hat (red)
    g.fillStyle(0xcc2222)
    g.fillRect(4, 0, 24, 8)
    g.fillRect(2, 8, 28, 4)

    // Face (skin)
    g.fillStyle(0xf4c78c)
    g.fillRect(4, 12, 24, 16)

    // Eyes
    g.fillStyle(0x000000)
    g.fillRect(8, 16, 6, 6)
    g.fillRect(18, 16, 6, 6)

    // Mustache
    g.fillStyle(0x5c3317)
    g.fillRect(6, 24, 8, 4)
    g.fillRect(18, 24, 8, 4)

    // Overalls (blue)
    g.fillStyle(0x1565c0)
    g.fillRect(4, 28, 24, 12)

    // Buttons
    g.fillStyle(0xffd700)
    g.fillRect(10, 30, 4, 4)
    g.fillRect(18, 30, 4, 4)

    // Legs (red)
    g.fillStyle(0xcc2222)
    g.fillRect(4, 40, 10, 8)
    g.fillRect(18, 40, 10, 8)

    // Shoes (brown)
    g.fillStyle(0x5c3317)
    g.fillRect(2, 44, 14, 4)
    g.fillRect(16, 44, 14, 4)

    rt.draw(g)
    g.destroy()
    this.finalize(rt, 'player')
  }

  generateCoin(): void {
    const size = 28
    const rt = this.rt('coin', size, size)
    const g = this.scene.add.graphics()

    // Coin body
    g.fillStyle(0xFFD700)
    g.fillCircle(size / 2, size / 2, 12)

    // Shine
    g.fillStyle(0xFFF176)
    g.fillCircle(size / 2 - 3, size / 2 - 3, 5)

    // Inner circle
    g.lineStyle(2, 0xFF8F00)
    g.strokeCircle(size / 2, size / 2, 8)

    // Dollar sign
    g.fillStyle(0xFF8F00)
    g.fillRect(size / 2 - 1, 6, 2, 16)
    g.fillRect(size / 2 - 5, 9, 10, 2)
    g.fillRect(size / 2 - 5, 17, 10, 2)

    rt.draw(g)
    g.destroy()
    this.finalize(rt, 'coin')
  }

  generateEnemyGoomba(worldIndex = 0): void {
    const w = 32, h = 32
    const rt = this.rt('goomba', w, h)
    const g = this.scene.add.graphics()

    const bodyColors = [0x6b3fa0, 0xc0392b, 0x8e44ad]
    const bodyColor = bodyColors[worldIndex % bodyColors.length]

    // Body
    g.fillStyle(bodyColor)
    g.fillEllipse(16, 20, 28, 22)

    // Feet
    g.fillStyle(0x1a1a2e)
    g.fillEllipse(8, 30, 14, 8)
    g.fillEllipse(24, 30, 14, 8)

    // Eyes (white)
    g.fillStyle(0xFFFFFF)
    g.fillCircle(10, 14, 6)
    g.fillCircle(22, 14, 6)

    // Pupils (angry)
    g.fillStyle(0x000000)
    g.fillCircle(11, 15, 3)
    g.fillCircle(23, 15, 3)

    // Eyebrows (angry V-shape)
    g.fillStyle(0x1a1a2e)
    g.fillRect(6, 8, 8, 2)
    g.fillRect(18, 8, 8, 2)

    // Frown
    g.fillStyle(0x1a1a2e)
    g.fillRect(10, 24, 12, 2)
    g.fillRect(10, 24, 2, 4)
    g.fillRect(20, 24, 2, 4)

    rt.draw(g)
    g.destroy()
    this.finalize(rt, 'goomba')
  }

  generateEnemyKoopa(worldIndex = 0): void {
    const w = 36, h = 44
    const rt = this.rt('koopa', w, h)
    const g = this.scene.add.graphics()

    const shellColors = [0x27ae60, 0xe74c3c, 0x8e44ad]
    const shellColor = shellColors[worldIndex % shellColors.length]

    // Shell
    g.fillStyle(shellColor)
    g.fillEllipse(18, 24, 32, 28)

    // Shell highlights
    g.fillStyle(0x2ecc71)
    g.fillEllipse(14, 18, 12, 10)
    g.lineStyle(1, 0x1a7a3a)
    g.strokeEllipse(18, 24, 30, 26)

    // Head
    g.fillStyle(0xf4c78c)
    g.fillCircle(18, 8, 10)

    // Eyes
    g.fillStyle(0x000000)
    g.fillCircle(14, 6, 3)
    g.fillCircle(22, 6, 3)

    // Eye whites
    g.fillStyle(0xFFFFFF)
    g.fillCircle(13, 5, 1)
    g.fillCircle(21, 5, 1)

    // Feet
    g.fillStyle(0xf4c78c)
    g.fillEllipse(8, 40, 16, 8)
    g.fillEllipse(28, 40, 16, 8)

    rt.draw(g)
    g.destroy()
    this.finalize(rt, 'koopa')
  }

  generateEnemySpike(worldIndex = 0): void {
    const w = 32, h = 40
    const rt = this.rt('spike', w, h)
    const g = this.scene.add.graphics()

    const colors = [0x1565c0, 0xb71c1c, 0x6a1b9a]
    const color = colors[worldIndex % colors.length]

    // Body
    g.fillStyle(color)
    g.fillRect(4, 16, 24, 20)

    // Spikes on top
    g.fillStyle(0xFFD700)
    for (let i = 0; i < 4; i++) {
      g.fillTriangle(4 + i * 8, 16, 8 + i * 8, 2, 12 + i * 8, 16)
    }

    // Eyes
    g.fillStyle(0xFF0000)
    g.fillCircle(10, 24, 4)
    g.fillCircle(22, 24, 4)

    // Pupils
    g.fillStyle(0xFFFF00)
    g.fillCircle(10, 24, 2)
    g.fillCircle(22, 24, 2)

    // Mouth
    g.fillStyle(0xFFFFFF)
    g.fillRect(8, 30, 16, 4)
    g.fillStyle(color)
    g.fillRect(9, 31, 2, 3)
    g.fillRect(13, 31, 2, 3)
    g.fillRect(17, 31, 2, 3)
    g.fillRect(21, 31, 2, 3)

    // Feet
    g.fillStyle(0x333)
    g.fillRect(4, 36, 10, 4)
    g.fillRect(18, 36, 10, 4)

    rt.draw(g)
    g.destroy()
    this.finalize(rt, 'spike')
  }

  generatePowerUpMushroom(): void {
    const w = 32, h = 32
    const rt = this.rt('mushroom', w, h)
    const g = this.scene.add.graphics()

    // Stem
    g.fillStyle(0xf4c78c)
    g.fillRect(8, 18, 16, 12)

    // Cap
    g.fillStyle(0xff3333)
    g.fillCircle(16, 14, 14)

    // White spots
    g.fillStyle(0xFFFFFF)
    g.fillCircle(10, 10, 4)
    g.fillCircle(22, 10, 4)
    g.fillCircle(16, 20, 3)

    // Eyes
    g.fillStyle(0x000000)
    g.fillCircle(12, 22, 2)
    g.fillCircle(20, 22, 2)

    rt.draw(g)
    g.destroy()
    this.finalize(rt, 'mushroom')
  }

  generatePowerUpFlower(): void {
    const w = 32, h = 32
    const rt = this.rt('flower', w, h)
    const g = this.scene.add.graphics()

    // Stem
    g.fillStyle(0x2ecc71)
    g.fillRect(14, 20, 4, 10)

    // Petals
    g.fillStyle(0xff9800)
    g.fillCircle(16, 8, 6) // top
    g.fillCircle(24, 14, 6) // right
    g.fillCircle(8, 14, 6)  // left
    g.fillCircle(22, 22, 6) // br
    g.fillCircle(10, 22, 6) // bl

    // Center
    g.fillStyle(0xffd700)
    g.fillCircle(16, 15, 7)

    // Face
    g.fillStyle(0x000000)
    g.fillCircle(13, 14, 2)
    g.fillCircle(19, 14, 2)
    g.fillRect(12, 18, 8, 2)

    rt.draw(g)
    g.destroy()
    this.finalize(rt, 'flower')
  }

  generatePowerUpStar(): void {
    const w = 32, h = 32
    const rt = this.rt('star', w, h)
    const g = this.scene.add.graphics()

    // Star shape
    g.fillStyle(0xFFD700)
    const cx = 16, cy = 16, r = 14, inner = 6
    const points: {x:number,y:number}[] = []
    for (let i = 0; i < 10; i++) {
      const angle = (i * Math.PI) / 5 - Math.PI / 2
      const radius = i % 2 === 0 ? r : inner
      points.push({ x: cx + Math.cos(angle) * radius, y: cy + Math.sin(angle) * radius })
    }
    g.fillPoints(points, true)

    // Glow
    g.lineStyle(2, 0xFFF176)
    g.strokePoints(points, true)

    // Eyes
    g.fillStyle(0x000000)
    g.fillCircle(12, 15, 2)
    g.fillCircle(20, 15, 2)

    // Smile
    g.fillRect(11, 19, 10, 2)

    rt.draw(g)
    g.destroy()
    this.finalize(rt, 'star')
  }

  generateTiles(worldIndex = 0): void {
    const groundColors = [0x1a5276, 0x7b241c, 0x4a235a]
    const groundColor = groundColors[worldIndex % groundColors.length]
    const groundLight = Phaser.Display.Color.IntegerToColor(groundColor)
    groundLight.lighten(15)

    // Ground tile
    {
      const rt = this.rt('ground', 32, 32)
      const g = this.scene.add.graphics()
      g.fillStyle(groundColor)
      g.fillRect(0, 0, 32, 32)
      g.lineStyle(1, groundLight.color)
      g.strokeRect(0, 0, 32, 32)
      g.fillStyle(groundLight.color, 0.3)
      g.fillRect(0, 0, 32, 4)
      rt.draw(g)
      g.destroy()
      this.finalize(rt, 'ground')
    }

    // Platform tile
    {
      const rt = this.rt('platform', 32, 16)
      const g = this.scene.add.graphics()
      g.fillStyle(groundColor)
      g.fillRect(0, 0, 32, 16)
      g.lineStyle(1, groundLight.color)
      g.strokeRect(0, 0, 32, 16)
      g.fillStyle(groundLight.color, 0.5)
      g.fillRect(0, 0, 32, 4)
      rt.draw(g)
      g.destroy()
      this.finalize(rt, 'platform')
    }
  }

  generateQuestionBlock(): void {
    const rt = this.rt('question_block', 32, 32)
    const g = this.scene.add.graphics()

    g.fillStyle(0xD4881D)
    g.fillRect(0, 0, 32, 32)
    g.fillStyle(0xF59B00)
    g.fillRect(2, 2, 28, 28)
    g.lineStyle(2, 0x000000)
    g.strokeRect(0, 0, 32, 32)

    // Question mark
    g.fillStyle(0xFFFFFF)
    g.fillRect(12, 6, 8, 2)   // top of Q
    g.fillRect(18, 6, 2, 8)   // right stem
    g.fillRect(12, 12, 8, 2)  // bend
    g.fillRect(12, 12, 2, 4)  // left drop
    g.fillRect(14, 14, 4, 2)  // dot top
    g.fillRect(14, 22, 4, 4)  // dot

    rt.draw(g)
    g.destroy()
    this.finalize(rt, 'question_block')
  }

  generateBrickBlock(): void {
    const rt = this.rt('brick', 32, 32)
    const g = this.scene.add.graphics()

    g.fillStyle(0xA0522D)
    g.fillRect(0, 0, 32, 32)

    // Brick pattern
    g.fillStyle(0x795548)
    // Row 1
    g.fillRect(0, 0, 14, 14)
    g.fillRect(18, 0, 14, 14)
    // Row 2 (offset)
    g.fillRect(6, 18, 20, 14)

    g.lineStyle(1, 0x5D4037)
    g.strokeRect(0, 0, 32, 32)

    rt.draw(g)
    g.destroy()
    this.finalize(rt, 'brick')
  }

  generateParticles(): void {
    // Coin particle
    {
      const rt = this.rt('particle_coin', 8, 8)
      const g = this.scene.add.graphics()
      g.fillStyle(0xFFD700)
      g.fillCircle(4, 4, 4)
      rt.draw(g)
      g.destroy()
      this.finalize(rt, 'particle_coin')
    }

    // Star particle
    {
      const rt = this.rt('particle_star', 8, 8)
      const g = this.scene.add.graphics()
      g.fillStyle(0xFFD700)
      g.fillRect(3, 0, 2, 8)
      g.fillRect(0, 3, 8, 2)
      rt.draw(g)
      g.destroy()
      this.finalize(rt, 'particle_star')
    }

    // Hit particle
    {
      const rt = this.rt('particle_hit', 6, 6)
      const g = this.scene.add.graphics()
      g.fillStyle(0xFF4444)
      g.fillCircle(3, 3, 3)
      rt.draw(g)
      g.destroy()
      this.finalize(rt, 'particle_hit')
    }
  }

  generateBackground(worldIndex = 0): void {
    const configs = [
      { sky: 0x001f5b, mid: 0x003994, far: 0x0d47a1 },
      { sky: 0x3e0000, mid: 0x7f0000, far: 0xb71c1c },
      { sky: 0x0d0030, mid: 0x380080, far: 0x6200ea },
    ]
    const c = configs[worldIndex % configs.length]

    // Sky layer
    {
      const rt = this.rt('bg_sky', 960, 540)
      const g = this.scene.add.graphics()
      g.fillGradientStyle(c.sky, c.sky, c.mid, c.mid, 1)
      g.fillRect(0, 0, 960, 540)
      // Stars
      g.fillStyle(0xFFFFFF, 0.8)
      for (let i = 0; i < 80; i++) {
        const sx = Math.random() * 960
        const sy = Math.random() * 300
        const sz = Math.random() * 2 + 1
        g.fillRect(sx, sy, sz, sz)
      }
      rt.draw(g)
      g.destroy()
      this.finalize(rt, 'bg_sky')
    }

    // Far mountains
    {
      const rt = this.rt('bg_mountains', 960, 200)
      const g = this.scene.add.graphics()
      g.fillStyle(c.far, 0.6)
      const peaks = [0, 120, 240, 360, 480, 600, 720, 840, 960]
      for (let i = 0; i < peaks.length - 1; i++) {
        const midX = (peaks[i] + peaks[i+1]) / 2
        const height = 60 + Math.random() * 80
        g.fillTriangle(peaks[i], 200, midX, 200 - height, peaks[i+1], 200)
      }
      rt.draw(g)
      g.destroy()
      this.finalize(rt, 'bg_mountains')
    }

    // Clouds / nebula
    {
      const rt = this.rt('bg_clouds', 960, 150)
      const g = this.scene.add.graphics()
      g.fillStyle(0xFFFFFF, 0.08)
      for (let i = 0; i < 6; i++) {
        const cx = i * 160 + 60
        const cy = 40 + Math.random() * 60
        g.fillCircle(cx, cy, 35)
        g.fillCircle(cx + 30, cy + 10, 28)
        g.fillCircle(cx - 25, cy + 10, 22)
      }
      rt.draw(g)
      g.destroy()
      this.finalize(rt, 'bg_clouds')
    }
  }

  generateHUDElements(): void {
    // Mini platform icons for each platform
    const platforms = [
      { key: 'icon_polymarket', color: 0x3498db },
      { key: 'icon_kalshi', color: 0xe74c3c },
      { key: 'icon_opinion', color: 0x9b59b6 },
    ]

    for (const p of platforms) {
      const rt = this.rt(p.key, 24, 24)
      const g = this.scene.add.graphics()
      g.fillStyle(p.color)
      g.fillCircle(12, 12, 11)
      g.lineStyle(2, 0xFFFFFF, 0.8)
      g.strokeCircle(12, 12, 10)
      g.fillStyle(0xFFFFFF)
      g.fillRect(8, 10, 8, 2)
      g.fillRect(10, 8, 4, 6)
      rt.draw(g)
      g.destroy()
      this.finalize(rt, p.key)
    }
  }

  /** Re-generate world-specific assets when switching worlds */
  updateWorldAssets(worldIndex: number): void {
    this.generateEnemyGoomba(worldIndex)
    this.generateEnemyKoopa(worldIndex)
    this.generateEnemySpike(worldIndex)
    this.generateTiles(worldIndex)
    this.generateBackground(worldIndex)
  }
}
