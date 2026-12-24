import type { TvState } from '../../../shared/types.ts'
import { Desk } from './Desk.tsx'
import { HIT_MS, type Scene } from './director.ts'
import { Dude } from './Dude.tsx'
import { deskPlace } from './layout.ts'
import { lookOf } from './looks.ts'

/** Gracze od lewej, w kolejności stałych miejsc. */
export const bySeat = (state: TvState) => [...state.players].sort((a, b) => a.seat - b.seat)

/** Pulpit gracza o danym ID albo null, gdy go nie ma. */
export function placeOf(state: TvState | null, playerId: string | null | undefined) {
  if (!state || !playerId) return null
  const index = bySeat(state).findIndex((player) => player.id === playerId)
  return index < 0 ? null : deskPlace(index, state.players.length)
}

type Props = {
  state: TvState
  acts: Scene['acts']
  now: number
  /** Gracz, na którego wszyscy patrzą. */
  starId: string | null
}

export function Players({ state, acts, now, starId }: Props) {
  const players = bySeat(state)
  // Po odsłonięciu muzyka gra dalej, choć zegar punktów stoi.
  const music = state.running || (state.phase === 'revealed' && state.musicOn)
  const star = placeOf(state, starId)
  return players.map((player, i) => {
    const { position, turn, scale } = deskPlace(i, players.length)
    const { id, name, score, connected } = player
    const look = lookOf(player.seat)
    const act = acts[id]
    // Blokada dotyczy jednej piosenki, więc na koniec gry wszyscy są kolorowi.
    const locked = player.locked && state.phase !== 'podium'
    // Tablica szarzeje dopiero, gdy rakieta trafi.
    const hit = locked && !(act?.kind === 'fall' && now < act.at + HIT_MS)
    const answering = state.phase === 'answering' && state.answering === name
    const gaze =
      star && id !== starId
        ? Math.max(-1, Math.min(1, Math.atan2(star.position[0] - position[0], star.position[2] - position[2]) - turn))
        : null
    return (
      <group key={id} position={position} rotation-y={turn} scale={scale}>
        <Desk name={name} score={score} look={look} grey={hit} lit={answering} />
        <group position-z={-0.7}>
          <Dude
            look={look}
            seed={player.seat}
            act={act}
            locked={locked}
            raised={answering}
            gaze={gaze}
            // Kto odpowiada, ten nie śpi, nawet gdy prowadzący wybrał go ręcznie bez telefonu.
            asleep={!connected && !answering}
            dancing={music && connected && !locked}
          />
        </group>
      </group>
    )
  })
}
