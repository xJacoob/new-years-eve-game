import type { ShotName } from './director.ts'
import { deskPlace } from './layout.ts'

type Vec = [number, number, number]
export type Shot = {
  from: Vec
  at: Vec
  /** Pionowy kąt widzenia w stopniach przy obrazie 16:9. */
  fov: number
  /** W przybliżeniu po tylu sekundach kamera jest na miejscu. */
  time: number
}

const GAME: Shot = { from: [0, 3, 7.2], at: [0, 3.75, -6], fov: 42.5, time: 0.55 }
const HALL: Shot = { from: [0, 9.4, 18], at: [0, 4.3, -3], fov: 52, time: 0.8 }

/** Ujęcia: skąd kamera patrzy, na co i jak szeroko. `target` to pulpit gracza w ujęciu z bliska. */
export function shotFor(name: ShotName, target: ReturnType<typeof deskPlace> | null): Shot {
  if (name === 'hall') return HALL
  if (name === 'game' || !target) return GAME
  const { position, turn, scale } = target
  const [x, , z] = position
  /** Punkt przed pulpitem, trochę z boku, żeby najazd był bardziej filmowy. */
  const from = (distance: number, height: number): Vec => [
    x + Math.sin(turn + 0.16) * distance,
    height * scale,
    z + Math.cos(turn + 0.16) * distance,
  ]
  return name === 'winner'
    ? { from: from(9, 1.8), at: [x, 1.45 * scale, z], fov: 48, time: 0.32 }
    : { from: from(6.1, 2), at: [x, 1.2 * scale, z], fov: 40, time: 0.32 }
}
