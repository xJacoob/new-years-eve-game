import type {
  Answer,
  HostState,
  PhoneState,
  PhoneStatus,
  PublicPlayer,
  PublicRound,
  TvState,
} from '../shared/types.ts'
import { fullSeconds, pointsAfter, type Game, type Player } from './game.ts'

// Jedyne miejsce, w którym decydujemy, co wychodzi z serwera na ekrany.
// Przepisujemy pola po jednym, żeby nic tajnego nie wysłało się przypadkiem.

type IsConnected = (playerId: string) => boolean

/** Miejsce w rankingu. Remis daje to samo miejsce, a następne jest pomijane: 1, 1, 3. */
const placeOf = (game: Game, { score }: Player) =>
  game.state.players.filter((other) => other.score > score).length + 1

function publicPlayers(game: Game, isConnected: IsConnected): PublicPlayer[] {
  const locked = game.round?.lockedIds ?? []
  return game.state.players
    .map((player) => ({
      id: player.id,
      name: player.name,
      score: player.score,
      seat: player.seat,
      place: placeOf(game, player),
      connected: isConnected(player.id),
      locked: locked.includes(player.id),
      thought: (!player.thoughtHidden && player.thought) || null,
    }))
    .sort((a, b) => b.score - a.score) // przy remisie zostaje kolejność dołączania
}

/** Odpowiedź wychodzi z serwera tylko w fazie `revealed`. */
function publicAnswer(game: Game): Answer | null {
  const { song, round, state } = game
  if (state.phase !== 'revealed' || !song || !round?.result) return null
  const { winnerId, points } = round.result
  return {
    title: song.title,
    artist: song.artist,
    cover: `https://i.ytimg.com/vi/${song.videoId}/hqdefault.jpg`,
    winner: state.players.find((player) => player.id === winnerId)?.name ?? null,
    points,
  }
}

function publicRound(game: Game): PublicRound {
  const elapsedMs = game.elapsedMs
  return {
    phase: game.state.phase,
    songNumber: game.songNumber,
    songCount: game.songs.length,
    points: pointsAfter(elapsedMs),
    seconds: fullSeconds(elapsedMs),
    running: game.clockRunning,
    answering: game.answering?.name ?? null,
    answer: publicAnswer(game),
  }
}

/** Telewizor widzą wszyscy, więc przed odsłonięciem nie ma tu nic o piosence poza numerem. */
export const viewForTv = (game: Game, isConnected: IsConnected): TvState => ({
  ...publicRound(game),
  players: publicPlayers(game, isConnected),
  musicOn: game.musicOn,
  quality: game.state.tvQuality,
  sound: game.state.tvSound,
})

export function viewForHost(game: Game, isConnected: IsConnected, problems: string[]): HostState {
  const { song, round, state } = game
  const undone = state.players.find((player) => player.id === state.undo?.playerId)
  return {
    ...viewForTv(game, isConnected),
    players: publicPlayers(game, isConnected).map((view) => {
      const player = state.players.find(({ id }) => id === view.id)
      return { ...view, hiddenThought: player?.thoughtHidden ? player.thought : null }
    }),
    problems,
    lockedSongs: game.lockedSongs,
    song: song
      ? {
          videoId: song.videoId,
          title: song.title,
          artist: song.artist,
          startAt: song.startAt ?? 0,
          position: round?.position ?? 0,
        }
      : null,
    undo: state.undo && undone ? { kind: state.undo.kind, name: undone.name } : null,
  }
}

export function viewForPhone(game: Game, player: Player): PhoneState {
  const status = phoneStatus(game, player)
  return {
    name: player.name,
    seat: player.seat,
    score: player.score,
    place: placeOf(game, player),
    songNumber: game.songNumber,
    status,
    points:
      status === 'answering'
        ? pointsAfter(game.elapsedMs)
        : status === 'won'
          ? game.round!.result!.points
          : null,
    answering: status === 'other' ? (game.answering?.name ?? null) : null,
    thought: player.thought,
    thoughtHidden: player.thoughtHidden,
  }
}

function phoneStatus(game: Game, { id }: Player): PhoneStatus {
  const { round, state } = game
  if (state.phase === 'podium') return 'podium'
  if (state.phase === 'revealed') return round?.result?.winnerId === id ? 'won' : 'revealed'
  if (round?.answeringId === id) return 'answering'
  if (round?.lockedIds.includes(id)) return 'locked'
  if (state.phase === 'answering') return 'other'
  return game.clockRunning ? 'buzz' : 'wait'
}
