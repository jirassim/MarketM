/**
 * 8-bit chiptune sound effects using Web Audio API.
 * No audio files needed – everything generated programmatically.
 */

let audioCtx: AudioContext | null = null

function getCtx(): AudioContext {
  if (!audioCtx || audioCtx.state === 'closed') {
    audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)()
  }
  return audioCtx
}

function resumeCtx(): void {
  const ctx = getCtx()
  if (ctx.state === 'suspended') ctx.resume()
}

type WaveType = 'square' | 'sawtooth' | 'triangle' | 'sine'

function playTone(
  freq: number,
  duration: number,
  type: WaveType = 'square',
  gain = 0.3,
  startOffset = 0
): void {
  const ctx = getCtx()
  const osc = ctx.createOscillator()
  const gainNode = ctx.createGain()

  osc.type = type
  osc.frequency.setValueAtTime(freq, ctx.currentTime + startOffset)

  gainNode.gain.setValueAtTime(gain, ctx.currentTime + startOffset)
  gainNode.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + startOffset + duration)

  osc.connect(gainNode)
  gainNode.connect(ctx.destination)

  osc.start(ctx.currentTime + startOffset)
  osc.stop(ctx.currentTime + startOffset + duration)
}

function playArpeggio(notes: number[], noteDuration: number, type: WaveType = 'square', gain = 0.2): void {
  notes.forEach((freq, i) => playTone(freq, noteDuration, type, gain, i * noteDuration))
}

export const SoundManager = {
  init(): void {
    resumeCtx()
  },

  /** Call after first user interaction to unlock audio on mobile */
  unlock(): void {
    resumeCtx()
  },

  jump(): void {
    resumeCtx()
    playTone(400, 0.05, 'square', 0.25)
    playTone(600, 0.1, 'square', 0.2, 0.05)
    playTone(800, 0.08, 'square', 0.15, 0.1)
  },

  coin(): void {
    resumeCtx()
    playTone(988, 0.06, 'square', 0.3)
    playTone(1319, 0.12, 'square', 0.25, 0.06)
  },

  powerUp(): void {
    resumeCtx()
    playArpeggio([261, 329, 392, 523, 659, 784], 0.08, 'square', 0.25)
  },

  starPowerUp(): void {
    resumeCtx()
    playArpeggio([523, 659, 784, 1047], 0.07, 'square', 0.3)
    setTimeout(() => playArpeggio([1047, 1319, 1047, 1319], 0.06, 'triangle', 0.2), 400)
  },

  enemyDie(): void {
    resumeCtx()
    playTone(440, 0.05, 'square', 0.2)
    playTone(220, 0.1, 'square', 0.25, 0.05)
    playTone(110, 0.15, 'sawtooth', 0.2, 0.12)
  },

  playerDie(): void {
    resumeCtx()
    playArpeggio([659, 523, 415, 330, 262, 208, 165, 131], 0.08, 'sawtooth', 0.25)
  },

  levelComplete(): void {
    resumeCtx()
    const melody = [523, 659, 784, 1047, 784, 1047, 1175, 1319]
    playArpeggio(melody, 0.12, 'square', 0.25)
  },

  gameOver(): void {
    resumeCtx()
    playArpeggio([440, 415, 392, 370, 349, 330, 311, 294], 0.15, 'sawtooth', 0.2)
  },

  menuSelect(): void {
    resumeCtx()
    playTone(880, 0.06, 'square', 0.2)
    playTone(1100, 0.08, 'square', 0.15, 0.06)
  },

  menuMove(): void {
    resumeCtx()
    playTone(440, 0.04, 'square', 0.1)
  },

  insightCollect(): void {
    resumeCtx()
    // "Correct Prediction!" sound
    playTone(523, 0.04, 'square', 0.2)
    playTone(659, 0.04, 'square', 0.2, 0.04)
    playTone(784, 0.04, 'square', 0.2, 0.08)
    playTone(1047, 0.12, 'square', 0.25, 0.12)
  },

  bgmBeat(): void {
    // Simple 8-bit bass beat for background ambiance
    resumeCtx()
    const ctx = getCtx()
    const osc = ctx.createOscillator()
    const gainNode = ctx.createGain()
    osc.type = 'square'
    osc.frequency.value = 80
    gainNode.gain.setValueAtTime(0.05, ctx.currentTime)
    gainNode.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.1)
    osc.connect(gainNode)
    gainNode.connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + 0.1)
  },

  playBGM(worldIndex: number): NodeJS.Timeout {
    // Simple repeating chiptune pattern
    const melodies = [
      [523, 659, 784, 659, 523, 392, 523, 0], // World 1
      [440, 554, 659, 554, 440, 330, 440, 0], // World 2
      [698, 880, 1047, 880, 698, 523, 698, 0], // World 3
    ]
    const melody = melodies[worldIndex % melodies.length]
    let step = 0

    const interval = setInterval(() => {
      const freq = melody[step % melody.length]
      if (freq > 0) {
        playTone(freq, 0.12, 'square', 0.08)
        if (step % 4 === 0) this.bgmBeat()
      }
      step++
    }, 200)

    return interval
  }
}
