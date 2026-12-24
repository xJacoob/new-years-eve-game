import type { HostState, Me, PublicPlayer, PublicRound, TvState } from '../shared/types.ts'
import { fullSeconds, pointsAfter, type Game, type GameState, type Player } from './game.ts'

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

function publicRound(game: Game): PublicRound {
  const elapsedMs = game.elapsedMs
  return {
    phase: game.state.phase,
    songNumber: game.songNumber,
    songCount: game.songs.length,
    points: pointsAfter(elapsedMs),
    seconds: fullSeconds(elapsedMs),
    running: game.clockRunning,
  }
}

/** Telewizor widzą wszyscy, więc nie może tu być tytułu, wykonawcy, linku ani ID filmu. */
export const viewForTv = (game: Game, players: PublicPlayer[]): TvState => ({
  ...publicRound(game),
  players,
})

export function viewForHost(game: Game, players: PublicPlayer[], problems: string[]): HostState {
  const { song, round } = game
  return {
    ...publicRound(game),
    players,
    problems,
    song: song
      ? {
          videoId: song.videoId,
          title: song.title,
          artist: song.artist,
          position: round?.position ?? 0,
        }
      : null,
  }
}
