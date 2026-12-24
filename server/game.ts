import { randomUUID } from 'node:crypto'
import type { Phase, PlayerReport } from '../shared/types.ts'
import type { CheckedSong } from './songs.ts'

// Zasady gry bez sieci i bez plików. Dzięki temu łatwo je testować.

export type Player = {
  /** Publiczny identyfikator, który mogą widzieć wszystkie ekrany. */
  id: string
  /** Tajny klucz. Zna go tylko telefon gracza i po nim serwer go rozpoznaje. */
  token: string
  name: string
  score: number
}

/** Stan jednej piosenki. Każda ma swój, więc można do niej wrócić. */
export type Round = {
  /** Ile milisekund muzyka naprawdę grała. Od tego zależą punkty. */
  elapsedMs: number
  /** Sekunda filmu, na której jesteśmy. Nie ma wpływu na punkty. */
  position: number
}

/** Wszystko, co zapisujemy na dysk. */
export type GameState = {
  version: 1
  players: Player[]
  phase: Phase
  /** ID filmu bieżącej piosenki. ID, a nie numer, bo kolejność w songs.ts może się zmienić. */
  songId: string | null
  rounds: Record<string, Round>
}

export type JoinResult = { ok: true; player: Player } | { ok: false; error: string }

export const MAX_NAME_LENGTH = 20

export const newGame = (): GameState => ({
  version: 1,
  players: [],
  phase: 'lobby',
  songId: null,
  rounds: {},
})

const START_POINTS = 1000
const POINTS_PER_SECOND = 40
const MIN_POINTS = 100
/** Tyle czekamy na znak życia od panelu, zanim uznamy, że muzyka nie gra. */
const PANEL_SILENCE_MS = 2500

export const fullSeconds = (elapsedMs: number) => Math.floor(elapsedMs / 1000)

export const pointsAfter = (elapsedMs: number) =>
  Math.max(MIN_POINTS, START_POINTS - POINTS_PER_SECOND * fullSeconds(elapsedMs))

/**
 * Przebieg gry. Metody zwracają true, gdy zmieniło się coś, co trzeba pokazać na ekranach.
 *
 * Faza `playing` znaczy "prowadzący chce, żeby grało". To jeszcze nie rusza punktów:
 * zegar chodzi dopiero wtedy, gdy panel potwierdzi, że muzyka naprawdę gra.
 */
export class Game {
  /** Chwila, od której zegar chodzi. null: zegar stoi. */
  private runningSince: number | null = null
  private lastReport = 0

  constructor(
    readonly state: GameState,
    readonly songs: CheckedSong[],
    private readonly now: () => number = () => performance.now(),
  ) {
    // Po restarcie serwera nikt jeszcze nie potwierdził, że muzyka gra.
    if (state.phase === 'playing') state.phase = 'paused'
    // Bieżącą piosenkę usunięto z songs.ts: zaczynamy od pierwszej na liście.
    if (state.phase !== 'lobby' && !this.song) this.load(songs[0])
  }

  get song() {
    return this.songs.find((song) => song.videoId === this.state.songId)
  }

  get songNumber() {
    return this.songs.findIndex((song) => song.videoId === this.state.songId) + 1
  }

  get round(): Round | undefined {
    return this.state.songId ? this.state.rounds[this.state.songId] : undefined
  }

  get clockRunning() {
    return this.runningSince !== null
  }

  get elapsedMs() {
    const sinceStart = this.runningSince === null ? 0 : this.now() - this.runningSince
    return (this.round?.elapsedMs ?? 0) + sinceStart
  }

  /** Z poczekalni do pierwszej piosenki. */
  start() {
    if (this.state.phase !== 'lobby' || this.songs.length === 0) return false
    this.load(this.songs[0])
    return true
  }

  play() {
    if (this.state.phase !== 'ready' && this.state.phase !== 'paused') return false
    this.state.phase = 'playing'
    return true
  }

  pause() {
    if (this.state.phase !== 'playing') return false
    this.stopClock()
    this.state.phase = 'paused'
    return true
  }

  /** Meldunek z panelu: czy muzyka naprawdę gra i na której sekundzie jest film. */
  report({ videoId, playing, position }: PlayerReport) {
    const round = this.round
    if (!round || videoId !== this.state.songId) return false // spóźniony, z innej piosenki
    round.position = position
    this.lastReport = this.now()

    const wasRunning = this.clockRunning
    if (playing && this.state.phase === 'playing') this.runningSince ??= this.now()
    else this.stopClock()
    return this.clockRunning !== wasRunning
  }

  /** Zatrzymuje zegar, gdy panel zamilkł, np. zawiesiła się przeglądarka. */
  checkPanel() {
    if (!this.clockRunning || this.now() - this.lastReport < PANEL_SILENCE_MS) return false
    this.stopClock()
    return true
  }

  /** Dopisuje do stanu czas, który minął od ruszenia zegara. Wołane przed zapisem. */
  settleClock() {
    if (this.runningSince === null || !this.round) return
    const now = this.now()
    this.round.elapsedMs += now - this.runningSince
    this.runningSince = now
  }

  private stopClock() {
    this.settleClock()
    this.runningSince = null
  }

  private load(song: CheckedSong | undefined) {
    this.stopClock()
    this.state.songId = song?.videoId ?? null
    this.state.phase = song ? 'ready' : 'lobby'
    if (song) this.state.rounds[song.videoId] ??= { elapsedMs: 0, position: song.startAt ?? 0 }
  }
}

/** Usuwa zbędne spacje i niewidoczne znaki sterujące. */
export const cleanName = (name: string) =>
  name.normalize('NFC').replace(/\p{Cc}/gu, ' ').replace(/\s+/g, ' ').trim()

const sameName = (a: string, b: string) => a.toLocaleLowerCase('pl') === b.toLocaleLowerCase('pl')

export const findByToken = (state: GameState, token: unknown) =>
  typeof token === 'string' ? state.players.find((player) => player.token === token) : undefined

/**
 * Dołącza gracza po imieniu.
 * - nowe imię: nowy gracz z 0 punktów
 * - imię rozłączonego gracza: powrót na jego miejsce, z jego punktami
 * - imię gracza, który jest teraz w grze: odmowa
 */
export function joinByName(
  state: GameState,
  rawName: unknown,
  isConnected: (playerId: string) => boolean,
): JoinResult {
  const name = typeof rawName === 'string' ? cleanName(rawName) : ''
  if (!name) return { ok: false, error: 'Wpisz swoje imię.' }
  if (name.length > MAX_NAME_LENGTH) {
    return { ok: false, error: `Imię może mieć najwyżej ${MAX_NAME_LENGTH} znaków.` }
  }

  const existing = state.players.find((player) => sameName(player.name, name))
  if (existing) {
    if (isConnected(existing.id)) {
      return {
        ok: false,
        error: 'To imię jest już w grze. Wybierz inne, a jeśli to Ty, spróbuj za 10 sekund.',
      }
    }
    // Nowy klucz, żeby poprzednie urządzenie nie grało dalej jako ta sama osoba.
    existing.token = randomUUID()
    return { ok: true, player: existing }
  }

  const player: Player = { id: randomUUID(), token: randomUUID(), name, score: 0 }
  state.players.push(player)
  return { ok: true, player }
}
