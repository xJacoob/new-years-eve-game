import type { ShotName } from './director.ts'
import { bannerPlace, CROWD_EYE, deskPlace } from './layout.ts'

type Vec = [number, number, number]
export type Shot = {
  from: Vec
  at: Vec
  /** Pionowy kąt widzenia w stopniach przy obrazie 16:9. */
  fov: number
  /** W przybliżeniu po tylu sekundach kamera jest na miejscu. */
  time: number
  /** Powolny przejazd: kamera przesuwa się i obraca do drugiego ustawienia. */
  glide?: { from: Vec; at: Vec; since: number; ms: number }
}

const GAME: Shot = { from: [0, 3, 7.2], at: [0, 3.75, -6], fov: 42.5, time: 0.55 }
const HALL: Shot = { from: [0, 9.4, 18], at: [0, 4.3, -3], fov: 52, time: 0.8 }

const CLOCK: Shot = { from: [0, 7.1, -2.2], at: [0, 7.7, -8], fov: 42, time: 0.5 }
const PODIUM_SHOT: Shot = { from: [0, 3.2, 8.7], at: [0, 3.2, -2.4], fov: 44, time: 0.55 }

/** Ujęcia: skąd kamera patrzy, na co i jak szeroko. `target` to pulpit gracza w ujęciu z bliska. */
export function shotFor(name: ShotName, target: ReturnType<typeof deskPlace> | null): Shot {
  if (name === 'hall') return HALL
  if (name === 'clock') return CLOCK
  if (name === 'podium') return PODIUM_SHOT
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

/** Połowa kąta, jaki widać w poziomie, pomniejszona o margines. */
const HALF_VIEW = 0.47

/** Publiczność na wprost. Kamera powoli jedzie wzdłuż transparentów, od lewej do prawej. */
export function crowdShot(banners: number, since: number, ms: number): Shot {
  const angles = Array.from({ length: banners }, (_, i) => Math.abs(bannerPlace(i, banners).angle))
  // Pół transparentu to około 0,16. Bez transparentów wystarcza lekki ruch.
  const swing = Math.max(0.1, Math.max(0, ...angles) + 0.16 - HALF_VIEW)
  const look = (turn: number): { from: Vec; at: Vec } => ({
    from: [CROWD_EYE[0] - Math.sin(turn) * 1.4, CROWD_EYE[1], CROWD_EYE[2]],
    at: [Math.sin(turn) * 10, CROWD_EYE[1] - 0.75, CROWD_EYE[2] + Math.cos(turn) * 10],
  })
  return { ...look(swing), fov: 38, time: 0.4, glide: { ...look(-swing), since, ms } }
}
