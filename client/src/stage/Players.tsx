import type { TvState } from '../../../shared/types.ts'
import { Desk } from './Desk.tsx'
import { Dude } from './Dude.tsx'
import { deskPlace } from './layout.ts'
import { lookOf } from './looks.ts'

/** Wszyscy gracze za pulpitami, od lewej w kolejności stałych miejsc. */
export function Players({ state }: { state: TvState }) {
  const players = [...state.players].sort((a, b) => a.seat - b.seat)
  // Po odsłonięciu muzyka gra dalej, choć zegar punktów stoi.
  const music = state.running || (state.phase === 'revealed' && state.musicOn)
  return players.map((player, i) => {
    const { position, turn, scale } = deskPlace(i, players.length)
    const look = lookOf(player.seat)
    const answering = state.phase === 'answering' && state.answering === player.name
    const { name, score, connected } = player
    // Blokada dotyczy jednej piosenki, więc na koniec gry wszyscy są kolorowi.
    const locked = player.locked && state.phase !== 'podium'
    return (
      <group key={player.id} position={position} rotation-y={turn} scale={scale}>
        <Desk name={name} score={score} look={look} grey={locked} lit={answering} />
        <group position-z={-0.7}>
          <Dude
            look={look}
            seed={player.seat}
            grey={locked}
            raised={answering}
            // Kto odpowiada, ten nie śpi, nawet gdy prowadzący wybrał go ręcznie bez telefonu.
            asleep={!connected && !answering}
            dancing={music && connected && !locked}
          />
        </group>
      </group>
    )
  })
}
