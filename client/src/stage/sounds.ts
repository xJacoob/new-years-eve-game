import type { StageEvent } from './director.ts'

// Wszystkie dźwięki telewizora powstają tutaj z prostych fal i szumu. Nic się nie pobiera.
// `out` to wyjście, a `at` to chwila początku na zegarze dźwięku, w sekundach.

type Ctx = BaseAudioContext
type Play = (ctx: Ctx, out: AudioNode, at: number) => void

let noise: AudioBuffer | null = null
/** Dwie sekundy szumu. Z niego są brawa, wybuchy i talerze. */
function noiseBuffer(ctx: Ctx) {
  if (noise?.sampleRate === ctx.sampleRate) return noise
  noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
  const data = noise.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  return noise
}

/** Głośność: szybki atak, potem wygasanie. */
function envelope(ctx: Ctx, out: AudioNode, at: number, volume: number, attack: number, length: number) {
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0.0001, at)
  gain.gain.linearRampToValueAtTime(volume, at + attack)
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length)
  gain.connect(out)
  return gain
}

function tone(
  ctx: Ctx,
  out: AudioNode,
  at: number,
  options: { from: number; to?: number; length: number; volume: number; type?: OscillatorType; attack?: number },
) {
  const { from, to = from, length, volume, type = 'triangle', attack = 0.01 } = options
  const wave = ctx.createOscillator()
  wave.type = type
  wave.frequency.setValueAtTime(from, at)
  wave.frequency.exponentialRampToValueAtTime(to, at + length)
  wave.connect(envelope(ctx, out, at, volume, attack, length))
  wave.start(at)
  wave.stop(at + length + 0.05)
}

function hiss(
  ctx: Ctx,
  out: AudioNode,
  at: number,
  options: { from: number; to?: number; length: number; volume: number; filter?: BiquadFilterType; q?: number; attack?: number },
) {
  const { from, to = from, length, volume, filter = 'bandpass', q = 0.8, attack = 0.005 } = options
  const source = ctx.createBufferSource()
  source.buffer = noiseBuffer(ctx)
  source.loop = true
  const shape = ctx.createBiquadFilter()
  shape.type = filter
  shape.Q.value = q
  shape.frequency.setValueAtTime(from, at)
  shape.frequency.exponentialRampToValueAtTime(to, at + length)
  source.connect(shape).connect(envelope(ctx, out, at, volume, attack, length))
  source.start(at, Math.random())
  source.stop(at + length + 0.05)
}

const buzz: Play = (ctx, out, at) => {
  tone(ctx, out, at, { from: 660, length: 0.22, volume: 0.35, type: 'square' })
  tone(ctx, out, at + 0.13, { from: 990, length: 0.5, volume: 0.35, type: 'square' })
  tone(ctx, out, at, { from: 110, to: 60, length: 0.4, volume: 0.5, type: 'sine' })
}

const NOTES = { C5: 523.3, E5: 659.3, G5: 784, C6: 1046.5, E6: 1318.5 }

const fanfare: Play = (ctx, out, at) => {
  const melody = [
    [NOTES.C5, 0, 0.16],
    [NOTES.E5, 0.13, 0.16],
    [NOTES.G5, 0.26, 0.16],
    [NOTES.C6, 0.39, 0.9],
  ] as const
  for (const [note, delay, length] of melody) {
    tone(ctx, out, at + delay, { from: note, length, volume: 0.2, type: 'sawtooth' })
    tone(ctx, out, at + delay, { from: note / 2, length, volume: 0.25 })
  }
  for (const note of [NOTES.E5, NOTES.G5, NOTES.E6]) {
    tone(ctx, out, at + 0.39, { from: note, length: 0.9, volume: 0.1, type: 'sawtooth' })
  }
}

const boom: Play = (ctx, out, at) => {
  tone(ctx, out, at, { from: 130, to: 34, length: 0.7, volume: 0.8, type: 'sine' })
  hiss(ctx, out, at, { from: 1800, to: 120, length: 0.8, volume: 0.6, filter: 'lowpass' })
}

/** Rakieta: gwizd w górę, a po nim wybuch i komiczny zjazd na podłogę. */
const rocket =
  (hitAfter: number): Play =>
  (ctx, out, at) => {
    tone(ctx, out, at, { from: 500, to: 2400, length: hitAfter, volume: 0.14, type: 'sine', attack: 0.1 })
    hiss(ctx, out, at, { from: 1200, to: 4200, length: hitAfter, volume: 0.14, attack: 0.2 })
    boom(ctx, out, at + hitAfter)
    tone(ctx, out, at + hitAfter + 0.15, { from: 900, to: 160, length: 0.8, volume: 0.16, type: 'sine' })
    tone(ctx, out, at + hitAfter + 1.05, { from: 120, to: 50, length: 0.25, volume: 0.5, type: 'sine' })
  }

const rewind: Play = (ctx, out, at) => {
  tone(ctx, out, at, { from: 220, to: 1100, length: 0.55, volume: 0.22, type: 'sine', attack: 0.05 })
  tone(ctx, out, at + 0.55, { from: NOTES.G5, length: 0.12, volume: 0.15 })
  tone(ctx, out, at + 0.66, { from: NOTES.C6, length: 0.3, volume: 0.15 })
}

const crackle = (length: number): Play => (ctx, out, at) => {
  for (let t = 0; t < length; t += 0.35 + Math.random() * 0.25) {
    tone(ctx, out, at + t, { from: 150, to: 45, length: 0.3, volume: 0.22, type: 'sine' })
    for (let i = 0; i < 5; i++) {
      hiss(ctx, out, at + t + 0.08 + Math.random() * 0.3, { from: 3000 + Math.random() * 4000, length: 0.05, volume: 0.12 })
    }
  }
}

/** Brawa: mnóstwo krótkich klaśnięć i szum okrzyków pod spodem. */
const applause = (length: number): Play => (ctx, out, at) => {
  hiss(ctx, out, at, { from: 1100, to: 900, length, volume: 0.16, q: 0.6, attack: 0.4 })
  for (let t = 0; t < length; t += 0.03) {
    const fade = Math.min(1, t * 2, (length - t) * 1.5)
    hiss(ctx, out, at + t + Math.random() * 0.03, {
      from: 900 + Math.random() * 1500,
      length: 0.045,
      volume: 0.24 * Math.max(0.05, fade),
      q: 1.4,
      attack: 0.002,
    })
  }
  // Pojedyncze "łuhu!"
  for (let i = 0; i < length; i++) {
    const from = 420 + Math.random() * 260
    tone(ctx, out, at + 0.2 + i + Math.random() * 0.6, { from, to: from * 1.9, length: 0.4, volume: 0.05, type: 'sawtooth', attack: 0.08 })
  }
}

/** Buczenie: kilkanaście niskich, lekko rozstrojonych głosów na "u". */
const boo = (length: number): Play => (ctx, out, at) => {
  const mouth = ctx.createBiquadFilter()
  mouth.type = 'lowpass'
  mouth.frequency.value = 420
  mouth.Q.value = 2
  mouth.connect(out)
  for (let i = 0; i < 14; i++) {
    const from = 95 + Math.random() * 95
    const start = at + Math.random() * 0.7
    const time = length - 0.9 - Math.random() * 0.8
    tone(ctx, mouth, start, { from, to: from * 0.8, length: time, volume: 0.13, type: 'sawtooth', attack: 0.25 })
  }
}

const bell: Play = (ctx, out, at) => {
  for (const [ratio, volume, length] of [
    [1, 0.4, 2.6],
    [2.0, 0.22, 1.9],
    [2.4, 0.16, 1.5],
    [3, 0.1, 1],
    [4.5, 0.06, 0.6],
  ] as const) {
    tone(ctx, out, at, { from: 262 * ratio, length, volume, type: 'sine', attack: 0.004 })
  }
}

const drumroll = (length: number): Play => (ctx, out, at) => {
  for (let t = 0; t < length; t += 0.045) {
    hiss(ctx, out, at + t, { from: 320, length: 0.06, volume: 0.12 + 0.3 * (t / length), q: 1.2, attack: 0.002 })
  }
}

const cymbal: Play = (ctx, out, at) =>
  hiss(ctx, out, at, { from: 6000, length: 1.4, volume: 0.25, filter: 'highpass' })

export type Cued = { at: number; play: Play }

/** Dźwięki danego zdarzenia. `at` to sekundy od jego początku. */
export function soundsFor(
  kind: StageEvent['kind'],
  times: { hit: number; joy: number; crowd: number; strike: number; reveals: number[] },
): Cued[] {
  switch (kind) {
    case 'buzz':
      return [{ at: 0, play: buzz }]
    case 'correct':
      return [
        { at: 0, play: fanfare },
        { at: 0.4, play: crackle(times.joy - 0.8) },
        { at: 0.3, play: applause(times.joy + times.crowd - 0.6) },
      ]
    case 'wrong':
      return [{ at: 0, play: rocket(times.hit) }]
    case 'undo':
      return [{ at: 0, play: rewind }]
    case 'reveal':
      return [{ at: 0.4, play: boo(times.crowd - 0.4) }]
    case 'podium':
      return [
        // Dwanaście uderzeń zegara.
        ...Array.from({ length: 12 }, (_, i) => ({ at: times.strike + i * 0.42, play: bell })),
        { at: times.strike, play: crackle(4) },
        { at: times.strike + 0.4, play: applause(4.5) },
        ...times.reveals.flatMap((at, i) => [
          { at: at - 1.5, play: drumroll(1.5) },
          { at, play: cymbal },
          { at, play: fanfare },
          { at: at + 0.2, play: applause(i === times.reveals.length - 1 ? 7 : 1.8) },
        ]),
      ]
    default:
      return []
  }
}
