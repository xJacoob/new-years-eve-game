import type { Accessory } from './looks.ts'
import { HIT_MS, JOY_MS, RISE_MS, type Act } from './director.ts'

// Pozy ludzika jako czyste funkcje czasu. Dzięki temu każdą animację można w dowolnej chwili
// przerwać, pominąć albo zacząć od środka.

type Vec = [number, number, number]
/** out: odchylenie w bok (3,14 to ręka w górze), forward: do przodu, reach: długość. */
type Arm = { out: number; forward: number; reach: number }

export type Pose = {
  move: Vec
  /** Obrót wokół środka ciała. */
  spin: Vec
  size: number
  squash: number
  head: Vec
  /** [lewa, prawa] z punktu widzenia kamery. */
  arms: [Arm, Arm]
  gear: { move: Vec; turn: Vec; size: number }
  eyes: number
  mouth: [number, number]
}

const arm = (out: number, forward = 0, reach = 1): Arm => ({ out, forward, reach })

export const standing = (): Pose => ({
  move: [0, 0, 0],
  spin: [0, 0, 0],
  size: 1,
  squash: 1,
  head: [0, 0, 0],
  arms: [arm(0.42, 0.25), arm(0.42, 0.25)],
  gear: { move: [0, 0, 0], turn: [0, 0, 0], size: 1 },
  eyes: 1,
  mouth: [1, 1],
})

/** Płynne przejście między pozami, liczba po liczbie. */
export function mix<T>(from: T, to: T, amount: number): T {
  if (typeof from === 'number') return (from + ((to as number) - from) * amount) as T
  if (Array.isArray(from)) return from.map((value, i) => mix(value, (to as unknown[])[i], amount)) as T
  const result: Record<string, unknown> = {}
  for (const key in from) result[key] = mix(from[key], to[key], amount)
  return result as T
}

const { PI, sin, cos, abs, min, max, floor } = Math
const TURN = 2 * PI
const clamp = (value: number) => min(1, max(0, value))
const smooth = (value: number) => clamp(value) ** 2 * (3 - 2 * clamp(value))
/** Postęp od 0 do 1 między dwiema chwilami. */
const span = (time: number, from: number, to: number) => clamp((time - from) / (to - from))

/** Taniec radości każdej postaci. `t` w sekundach. */
const DANCES: Record<Accessory, (t: number) => Partial<Pose>> = {
  // Salto za saltem, a cylinder podskakuje osobno.
  cylinder: (t) => {
    const p = t % 1.15
    const jump = span(p, 0.12, 0.95)
    const up = sin(PI * jump)
    return {
      move: [0, up * 1.15, 0],
      spin: [-TURN * smooth(jump), 0, 0],
      squash: jump === 0 || jump === 1 ? 0.86 : 1.06,
      arms: [arm(2.6), arm(2.6)],
      gear: { move: [0, up * 0.5, 0], turn: [0, t * 5, 0], size: 1 },
    }
  },
  // Robot: skokowe ruchy pod kątem prostym.
  'okulary 2027': (t) => {
    const beat = floor(t / 0.36)
    const snap = smooth(((t / 0.36) % 1) * 3)
    const side = (n: number) => (n % 2 ? 1 : -1)
    const turn = side(beat - 1) + (side(beat) - side(beat - 1)) * snap
    return {
      move: [turn * 0.12, 0.1 * abs(turn), 0],
      spin: [0, turn * 0.55, 0],
      head: [0, -turn * 0.7, turn * 0.12],
      arms: [arm(1.57 + turn * 0.9, 0.2), arm(1.57 - turn * 0.9, 0.2)],
    }
  },
  // Bączek.
  czapeczka: (t) => ({
    move: [sin(t * 3.1) * 0.35, 0.2 * abs(sin(t * 6)), 0],
    spin: [0, t * 13, sin(t * 3.1) * 0.22],
    arms: [arm(1.6), arm(1.6)],
    gear: { move: [0, 0.05, 0], turn: [0, 0, 0], size: 1.2 },
  }),
  // Gitara powietrzna i machanie głową.
  słuchawki: (t) => ({
    move: [sin(t * 2.4) * 0.3, 0.3 * abs(sin(t * 5.2)), 0],
    spin: [-0.15, sin(t * 2.4) * 0.5, 0.12 * sin(t * 5.2)],
    head: [0.45 * sin(t * 15), 0, 0.2 * sin(t * 7.5)],
    arms: [arm(1.75, 0.5, 1.15), arm(0.35 + 0.35 * sin(t * 22), 1.15)],
  }),
  // Mucha kręci się jak śmigło i unosi ludzika.
  mucha: (t) => ({
    move: [sin(t * 2.2) * 0.45, 0.8 * smooth(t / 0.8) + 0.18 * sin(t * 3.4), 0],
    spin: [0, 0, 0.28 * sin(t * 2.2)],
    head: [-0.2, 0, 0],
    arms: [arm(1.3 + 0.3 * sin(t * 18)), arm(1.3 - 0.3 * sin(t * 18))],
    gear: { move: [0, 0, 0.05], turn: [0, 0, t * 26], size: 1.15 },
  }),
  // Piruety baletowe.
  kokarda: (t) => ({
    move: [0, 0.35 * abs(sin(t * 3.2)), 0],
    spin: [0, t * 9, 0.08 * sin(t * 9)],
    squash: 1.08,
    arms: [arm(2.72, 0, 1.25), arm(2.72, 0, 1.25)],
    gear: { move: [0, 0.03, 0], turn: [0, 0, 0.3 * sin(t * 12)], size: 1.25 },
  }),
  // Disco: palec w górę i na skos w dół.
  gwiazdki: (t) => {
    const up = 0.5 + 0.5 * sin(t * 6.4)
    return {
      move: [cos(t * 6.4) * 0.16, 0.12 * abs(cos(t * 6.4)), 0],
      spin: [0, 0.3 * cos(t * 3.2), 0.24 * sin(t * 6.4)],
      head: [0, 0.35 * sin(t * 6.4), 0.15 * cos(t * 6.4)],
      arms: [arm(0.95, 0.5), arm(0.2 + 2.45 * up, 0.75 * (1 - up), 1 + 0.5 * up)],
    }
  },
  // Kłania się melonikiem i przytupuje na boki.
  melonik: (t) => {
    const kick = sin(t * 6.8)
    return {
      move: [kick * 0.28, 0.4 * abs(cos(t * 6.8)), 0],
      spin: [0, 0, -kick * 0.42],
      head: [0.1, 0, kick * 0.3],
      arms: [arm(1.2, -0.4), arm(2.45 + 0.2 * sin(t * 13.6), 0.1, 1.35)],
      gear: { move: [0.72, 0.42 + 0.1 * sin(t * 13.6), 0.05], turn: [0, 0, -0.5 + 0.35 * sin(t * 13.6)], size: 1 },
    }
  },
  // Boa wiruje nad głową jak lasso.
  boa: (t) => ({
    move: [cos(t * 5) * 0.26, 0.1 + 0.1 * sin(t * 10), sin(t * 5) * 0.12],
    spin: [0.12 * sin(t * 5), 0.4 * sin(t * 2.5), 0.2 * cos(t * 5)],
    head: [-0.12, 0, -0.18 * cos(t * 5)],
    arms: [arm(1.1 + 0.2 * sin(t * 10), 0.3), arm(2.7, 0, 1.55)],
    gear: { move: [0.12 * cos(t * 11), 1.28, 0.12 * sin(t * 11)], turn: [0.22 * sin(t * 11), t * 11, 0.22 * cos(t * 11)], size: 1.35 },
  }),
}

export const dancePose = (accessory: Accessory, t: number): Pose => ({
  ...standing(),
  mouth: [1.15, 1.35],
  eyes: 1.12,
  ...DANCES[accessory](t),
})

/** Odległość miejsca przed pulpitem i czas skoku. */
const FRONT = 1.9
const HOP_MS = 480

/** Leży na brzuchu przed pulpitem, brodą na podłodze, twarzą do kamery. */
const lying = (t: number): Pose => ({
  ...standing(),
  move: [0, -0.77, 2.75],
  // Lekko na skos, żeby zza głowy było widać resztę.
  spin: [PI / 2, 0, 0.42],
  size: 0.85,
  squash: 1 + 0.02 * sin(t * 1.8),
  head: [-1.08, 0.12 * sin(t * 0.8), -0.25],
  arms: [arm(1.95), arm(1.95)],
  mouth: [0.8, 0.5],
})

const surprised = (t: number): Pose => ({
  ...standing(),
  move: [0.02 * sin(t * 55), 0, 0],
  squash: 1.05,
  head: [-0.32, 0, 0],
  arms: [arm(2.2 + 0.08 * sin(t * 40)), arm(2.2 - 0.08 * sin(t * 40))],
  eyes: 1.42,
  mouth: [0.55, 1.9],
})

const HIT = HIT_MS / 1000
const LAND = HIT + 1.05

/** Zdziwienie, wybuch, lot nad pulpitem i plask na scenę. */
export function fallPose(t: number): Pose {
  if (t < HIT) return mix(standing(), surprised(t), smooth(span(t, 0.15, 0.4)))
  const flat = lying(t)
  if (t > LAND + 0.55) return flat
  if (t < LAND) {
    const p = span(t, HIT, LAND)
    const pose = mix<Pose>({ ...surprised(t), head: [0, 0, 0] }, { ...flat, head: [-0.4, 0, 0] }, p)
    pose.move[1] += 2.1 * 4 * p * (1 - p)
    pose.spin = [(TURN + PI / 2) * p, 0, 0.42 * p]
    pose.arms = [arm(1.6 + sin(t * 30)), arm(1.6 - sin(t * 30))]
    return pose
  }
  // Odbija się raz od podłogi i rozpłaszcza.
  const p = span(t, LAND, LAND + 0.55)
  flat.move[1] += 0.32 * sin(PI * p) * (1 - p)
  flat.squash = 1 - 0.22 * cos(PI * p) * (1 - p)
  return flat
}

/** Wstaje, przeskakuje z powrotem za pulpit i się otrzepuje. */
export function risePose(t: number, t0 = RISE_MS / 1000): Pose {
  const up = smooth(span(t, 0, 0.6))
  const front: Pose = { ...standing(), move: [0, 0, FRONT] }
  if (t < 0.7) return mix(lying(t), front, up)
  if (t < 1.25) {
    const p = span(t, 0.7, 1.25)
    const pose = mix(front, standing(), smooth(p))
    pose.move[1] += 1.7 * 4 * p * (1 - p)
    pose.arms = [arm(2.4), arm(2.4)]
    pose.spin = [-TURN * smooth(p), 0, 0]
    return pose
  }
  // Otrzepuje się: ręce na zmianę klepią brzuch, głowa się trzęsie.
  const shake = sin(t * 26) * (1 - span(t, t0 - 0.35, t0))
  return {
    ...standing(),
    spin: [0, 0.1 * shake, 0],
    head: [0.15, 0.32 * shake, 0],
    arms: [arm(-0.25 + 0.4 * shake, 0.95), arm(-0.25 - 0.4 * shake, 0.95)],
    mouth: [0.8, 0.7],
  }
}

/** Klaszcze w rytm. */
export const clapPose = (t: number): Pose => {
  const open = 0.5 + 0.5 * sin(t * 11)
  return {
    ...standing(),
    move: [0, 0.05 * abs(sin(t * 5.5)), 0],
    head: [0, 0, 0.06 * sin(t * 5.5)],
    arms: [arm(-0.32 + 0.6 * open, 2.1, 1.05), arm(-0.32 + 0.6 * open, 2.1, 1.05)],
    mouth: [1.1, 1.1],
  }
}

/** Poza z animacji albo null, gdy już się skończyła. `ms` to czas od jej początku. */
export function actPose(act: Act, ms: number, accessory: Accessory, usual: Pose): Pose | null {
  const t = ms / 1000
  if (act.kind === 'fall') return fallPose(t)
  if (act.kind === 'dance') return mix(usual, dancePose(accessory, t), smooth(t / 0.4))
  if (act.kind === 'clap') return mix(usual, clapPose(t), smooth(t / 0.4))
  if (act.kind === 'rise') return ms < RISE_MS ? mix(risePose(t), usual, span(t, 2.2, 2.4)) : null
  if (ms >= JOY_MS) return null
  // Przeskakuje przed pulpit, żeby było widać cały taniec, a na koniec wraca.
  const out = span(ms, 0, HOP_MS)
  const back = span(ms, JOY_MS - HOP_MS, JOY_MS)
  const amount = smooth(out) * (1 - smooth(back))
  const dance = dancePose(accessory, t)
  // Na końcu nie odwijamy wszystkich obrotów, tylko dokręcamy do najbliższego pełnego.
  if (amount < 1) dance.spin = dance.spin.map((angle) => angle - TURN * Math.round(angle / TURN)) as Vec
  dance.move[2] += FRONT
  dance.move[1] += 1.9 * (sin(PI * out) + sin(PI * back))
  return mix(usual, dance, amount)
}

/** Jak bardzo ludzik jest osmalony, od 0 do 1. */
export function sootOf(act: Act | undefined, ms: number, locked: boolean) {
  if (act?.kind === 'fall') return span(ms, HIT_MS, HIT_MS + 120)
  if (act?.kind === 'rise') return 1 - span(ms, 900, RISE_MS)
  return locked ? 1 : 0
}

/** Czy dodatek odleciał od ludzika i gdzie teraz jest (względem miejsca gracza). */
export function lostGear(act: Act, ms: number, side: number) {
  const t = ms / 1000
  const rest: Vec = [side * 0.78, 0.2, 2.1]
  if (act.kind === 'rise') {
    // Wraca łukiem na głowę.
    const p = smooth(span(t, 0.9, 1.5))
    if (p >= 1) return null
    return { move: mix(rest, [0, 1.84, 0] as Vec, p).map((v, i) => (i === 1 ? v + 1.2 * 4 * p * (1 - p) : v)) as Vec, turn: [0, 0, side * 1.2 * (1 - p)] as Vec }
  }
  if (act.kind !== 'fall' || t < HIT) return null
  const p = span(t, HIT, HIT + 1.5)
  return {
    move: [rest[0] * p, 1.84 + (rest[1] - 1.84) * p + 3 * 4 * p * (1 - p), rest[2] * p] as Vec,
    turn: [9 * p * (1 - p) * 4, 0, side * (1.2 + TURN * 2 * (1 - p))] as Vec,
  }
}
