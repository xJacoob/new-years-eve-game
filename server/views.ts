import type { Me, PublicPlayer } from '../shared/types.ts'
import type { GameState, Player } from './game.ts'

// Jedyne miejsce, w którym decydujemy, co wychodzi z serwera na ekrany.
// Przepisujemy pola po jednym, żeby nic tajnego nie wysłało się przypadkiem.

export function publicPlayers(
  state: GameState,
  isConnected: (playerId: string) => boolean,
): PublicPlayer[] {
  return state.players
    .map(({ id, name, score }) => ({ id, name, score, connected: isConnected(id) }))
    .sort((a, b) => b.score - a.score) // przy remisie zostaje kolejność dołączania
}

export const viewForPlayer = ({ id, name, score }: Player): Me => ({ id, name, score })
