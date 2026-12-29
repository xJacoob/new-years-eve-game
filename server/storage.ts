import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import type { Phase } from '../shared/types.ts'
import { Library, type StoredSong } from './library.ts'
import type { SavedPlaylist } from './playlist.ts'
import { checkSong, checkSongs, type CheckedSong } from './songs.ts'
import { freeSeat, isTvQuality, newGame, newRound, type GameState, type Player } from './game.ts'

/** Wczytuje zapisaną grę. Gdy pliku nie ma, zaczyna nową. */
export function loadGame(file: string): GameState {
  const state = readFile(file, 'zapisu gry', (data) => {
    // Starszy zapis może nie mieć nowszych pól, więc uzupełniamy je domyślnymi.
    if (isGameState(data)) {
      const rounds = Object.entries(data.rounds ?? {}).map(([id, round]) => [
        id,
        { ...newRound(), ...round },
      ])
      const state: GameState = { ...newGame(), ...data, rounds: Object.fromEntries(rounds) }
      state.players = withSeats(state.players).map((player) => ({
        ...player,
        thought: typeof player.thought === 'string' ? player.thought : '',
        thoughtHidden: player.thoughtHidden === true,
      }))
      if (!isTvQuality(state.tvQuality)) state.tvQuality = 'auto'
      if (typeof state.tvSound !== 'boolean') state.tvSound = true
      return state
    }
    return null
  })
  return state ?? newGame()
}

/**
 * Czyta plik JSON. Zwraca null, gdy go nie ma albo jest uszkodzony. `parse` zwraca null, gdy
 * nie rozpoznaje zawartości.
 */
function readFile<T>(file: string, what: string, parse: (data: unknown) => T | null): T | null {
  if (!existsSync(file)) return null
  try {
    const result = parse(JSON.parse(readFileSync(file, 'utf8')))
    if (result === null) throw new Error('nieznany format')
    return result
  } catch (error) {
    // Nie kasujemy uszkodzonego pliku. Odkładamy go na bok, żeby dało się go odratować.
    const backup = `${file}.uszkodzony-${Date.now()}`
    renameSync(file, backup)
    console.error(`  ! Nie udało się wczytać ${what} (${(error as Error).message}).`)
    console.error(`  ! Zaczynam od nowa, a stary plik jest tutaj: ${backup}`)
    return null
  }
}

export type PlaylistsFile = { current: CheckedSong[]; saved: SavedPlaylist[] }

/** Playlista gry i playlisty zapisane pod nazwą. null: jeszcze ich nie zapisano. */
export const loadPlaylists = (file: string): PlaylistsFile | null =>
  readFile(file, 'playlist', (data) => {
    const { version, current, saved } = (data ?? {}) as { version?: unknown } & Partial<PlaylistsFile>
    if (version !== 1 || !Array.isArray(current) || !Array.isArray(saved)) return null
    return {
      current: checkSongs(current).songs,
      saved: saved
        .filter((playlist) => typeof playlist?.name === 'string' && Array.isArray(playlist.songs))
        .map(({ name, songs }) => ({ name, songs: checkSongs(songs).songs })),
    }
  })

/** Biblioteka piosenek. null: jeszcze jej nie zapisano. */
export const loadLibrary = (file: string): Library | null =>
  readFile(file, 'biblioteki', (data) => {
    const { version, songs } = (data ?? {}) as { version?: unknown; songs?: unknown }
    if (version !== 1 || !Array.isArray(songs)) return null
    return new Library(
      songs.filter(
        (song): song is StoredSong =>
          'song' in checkSong(song) && typeof song.videoId === 'string' && typeof song.category === 'string',
      ),
    )
  })

/**
 * Zapisuje dane. Najpierw do pliku obok, potem podmiana nazwy. Podmiana jest
 * natychmiastowa, więc awaria w połowie zapisu nie zniszczy poprzedniego stanu.
 */
export function saveFile(file: string, data: object) {
  mkdirSync(path.dirname(file), { recursive: true })
  const temporary = `${file}.tmp`
  writeFileSync(temporary, JSON.stringify(data, null, 2))
  renameSync(temporary, file)
}

export const saveGame = (file: string, state: GameState) => saveFile(file, state)

/** Zapis sprzed sceny 3D nie ma numerów pulpitów. Brakujące i powtórzone nadajemy od nowa. */
function withSeats(players: Player[]) {
  const seated: Player[] = []
  for (const player of players) {
    const valid = Number.isInteger(player.seat) && player.seat >= 0
    const taken = seated.some(({ seat }) => seat === player.seat)
    seated.push(valid && !taken ? player : { ...player, seat: freeSeat([...seated, ...players]) })
  }
  return seated
}

const PHASES: unknown[] = [
  'lobby',
  'ready',
  'playing',
  'paused',
  'answering',
  'revealed',
  'podium',
] satisfies Phase[]

function isGameState(data: unknown): data is GameState {
  const state = data as Partial<GameState> | null
  return (
    state?.version === 1 &&
    Array.isArray(state.players) &&
    state.players.every(
      (p) =>
        typeof p?.id === 'string' &&
        typeof p.token === 'string' &&
        typeof p.name === 'string' &&
        Number.isFinite(p.score),
    ) &&
    (state.phase === undefined || PHASES.includes(state.phase)) &&
    Object.values(state.rounds ?? {}).every(
      (round) => Number.isFinite(round?.elapsedMs) && Number.isFinite(round.position),
    )
  )
}
