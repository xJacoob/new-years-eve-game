import { randomUUID } from 'node:crypto'
import { MAX_THOUGHT_LENGTH, type Phase, type PlayerReport, type TvQuality } from '../shared/types.ts'
import type { CheckedSong } from './songs.ts'

// Zasady gry bez sieci i bez plików. Dzięki temu łatwo je testować.

export type Player = {
  /** Publiczny identyfikator, który mogą widzieć wszystkie ekrany. */
  id: string
  /** Tajny klucz. Zna go tylko telefon gracza i po nim serwer go rozpoznaje. */
  token: string
  name: string
  score: number
  /** Numer pulpitu na telewizorze. Nie zmienia się, choć ranking tak. */
  seat: number
  /** Zdanie na transparent w publiczności. Puste: gracz nic nie napisał. */
  thought: string
  /** Prowadzący ukrył to zdanie. Nowe pokazuje się od razu. */
  thoughtHidden: boolean
}

/** Stan jednej piosenki. Każda ma swój, więc można do niej wrócić. */
export type Round = {
  /** Ile milisekund muzyka naprawdę grała. Od tego zależą punkty. */
  elapsedMs: number
  /** Sekunda filmu, na której jesteśmy. Nie ma wpływu na punkty. */
  position: number
  /** Gracze, którzy się pomylili w tej piosence. */
  lockedIds: string[]
  /** Kto teraz odpowiada. */
  answeringId: string | null
  /** Wynik po odsłonięciu. winnerId to null, gdy nikt nie zgadł. */
  result: { winnerId: string | null; points: number } | null
}

/** Co zapamiętujemy o ostatniej decyzji, żeby móc ją cofnąć. */
export type Undo = {
  kind: 'correct' | 'wrong'
  playerId: string
  /** Punkty przyznane przez "Dobrze". Przy "Źle" zero. */
  points: number
  /** Zegar w chwili decyzji. */
  elapsedMs: number
}

/** Wszystko, co zapisujemy na dysk. */
export type GameState = {
  version: 1
  players: Player[]
  phase: Phase
  /** ID filmu bieżącej piosenki. ID, a nie numer, bo kolejność na playliście może się zmienić. */
  songId: string | null
  rounds: Record<string, Round>
  /** Czy po odsłonięciu odpowiedzi muzyka ma grać dalej. */
  musicAfterReveal: boolean
  undo: Undo | null
  tvQuality: TvQuality
  /** Efekty dźwiękowe na telewizorze. */
  tvSound: boolean
}

export type JoinResult = { ok: true; player: Player } | { ok: false; error: string }

export const MAX_NAME_LENGTH = 20

export const newGame = (): GameState => ({
  version: 1,
  players: [],
  phase: 'lobby',
  songId: null,
  rounds: {},
  musicAfterReveal: false,
  undo: null,
  tvQuality: 'auto',
  tvSound: true,
})

/** Najniższy wolny numer pulpitu. */
export function freeSeat(players: Pick<Player, 'seat'>[]) {
  let seat = 0
  while (players.some((player) => player.seat === seat)) seat++
  return seat
}

export const isTvQuality = (value: unknown): value is TvQuality =>
  value === 'auto' || value === 'high' || value === 'low'

export const newRound = (position = 0): Round => ({
  elapsedMs: 0,
  position,
  lockedIds: [],
  answeringId: null,
  result: null,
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
    /** Playlista gry. Zmieniają ją tylko `arrange` i `replaceSong`. */
    public songs: CheckedSong[],
    private readonly now: () => number = () => performance.now(),
  ) {
    // Po restarcie serwera nikt jeszcze nie potwierdził, że muzyka gra.
    if (state.phase === 'playing') state.phase = 'paused'
    state.musicAfterReveal = false
    if (state.phase === 'answering' && !this.answering) state.phase = 'paused'
    // Bieżącej piosenki nie ma na playliście, np. zniknął plik: zaczynamy od pierwszej na liście.
    if (!['lobby', 'podium'].includes(state.phase) && !this.song) this.load(songs[0])
  }

  get song() {
    return this.songs.find((song) => song.videoId === this.state.songId)
  }

  get songNumber() {
    return this.songs.findIndex((song) => song.videoId === this.state.songId) + 1
  }

  /**
   * Ile piosenek z początku playlisty nie wolno już ruszyć: wszystkie do bieżącej albo ostatniej
   * granej włącznie. Dzięki temu numery zagranych nigdy się nie zmieniają.
   */
  get lockedSongs() {
    const lastPlayed = this.songs.findLastIndex(({ videoId }) => this.wasPlayed(videoId))
    return Math.max(this.songNumber, lastPlayed + 1)
  }

  /** Układa playlistę od nowa. Zagrane i bieżąca zostają na początku, a powtórki odpadają. */
  arrange(songs: CheckedSong[]) {
    const seen = new Set<string>()
    const next = [...this.songs.slice(0, this.lockedSongs), ...songs].filter(({ videoId }) => {
      if (seen.has(videoId)) return false
      seen.add(videoId)
      return true
    })
    if (next.length === this.songs.length && next.every((song, i) => song.videoId === this.songs[i]!.videoId)) {
      return false
    }
    for (const { videoId } of this.songs) if (!seen.has(videoId)) delete this.state.rounds[videoId]
    this.songs = next
    return true
  }

  /** Podmienia dane piosenki na playliście, np. poprawiony tytuł. Punktów i rund nie rusza. */
  replaceSong(videoId: string, song: CheckedSong) {
    this.songs = this.songs.map((old) => (old.videoId === videoId ? song : old))
    const round = this.state.rounds[videoId]
    if (song.videoId !== videoId) delete this.state.rounds[videoId]
    // Piosenka, która jeszcze nie grała, zacznie od nowego miejsca.
    else if (round && !this.wasPlayed(videoId)) round.position = song.startAt ?? 0
  }

  get round(): Round | undefined {
    return this.state.songId ? this.state.rounds[this.state.songId] : undefined
  }

  get answering() {
    return this.player(this.round?.answeringId)
  }

  /** Czy odtwarzacz ma teraz grać. */
  get musicOn() {
    const { phase, musicAfterReveal } = this.state
    return phase === 'playing' || (phase === 'revealed' && musicAfterReveal)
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

  next() {
    return this.step(1)
  }

  previous() {
    return this.step(-1)
  }

  /** Koniec gry. Gdy ktoś odpowiada, trzeba go najpierw ocenić. */
  finish() {
    const { phase } = this.state
    if (phase === 'lobby' || phase === 'answering' || phase === 'podium') return false
    this.stopClock()
    this.state.musicAfterReveal = false
    this.state.undo = null
    this.state.phase = 'podium'
    return true
  }

  /** Z podium z powrotem do piosenki, na której skończyliśmy. */
  resume() {
    if (this.state.phase !== 'podium') return false
    this.load(this.song ?? this.songs[0])
    return true
  }

  /** Ręczna korekta punktów. */
  adjust(playerId: string, points: number) {
    const player = this.player(playerId)
    if (!player || !Number.isSafeInteger(points) || points === 0) return false
    player.score += points
    return true
  }

  removePlayer(playerId: string) {
    const player = this.player(playerId)
    if (!player) return false
    this.state.players = this.state.players.filter((other) => other !== player)
    if (this.state.undo?.playerId === playerId) this.state.undo = null
    if (this.state.phase === 'answering' && this.round?.answeringId === playerId) {
      this.round.answeringId = null
      this.state.phase = 'paused' // prowadzący sam zdecyduje, kiedy grać dalej
    }
    return true
  }

  /** Od nowa: poczekalnia i wszystkie piosenki od 1000 punktów. */
  reset(keepPlayers: boolean) {
    this.stopClock()
    const players = keepPlayers ? this.state.players.map((p) => ({ ...p, score: 0 })) : []
    const { tvQuality, tvSound } = this.state // ustawienia telewizora zostają
    Object.assign(this.state, newGame(), { players, tvQuality, tvSound })
    return true
  }

  /** Zdanie gracza na transparent. Za długie przycinamy, bo na telewizorze się nie zmieści. */
  setThought(playerId: string, text: unknown) {
    const player = this.player(playerId)
    if (!player || typeof text !== 'string') return false
    const thought = Array.from(cleanName(text)).slice(0, MAX_THOUGHT_LENGTH).join('').trim()
    // To samo zdanie wysłane drugi raz nie może obejść ukrycia.
    if (thought === player.thought) return false
    player.thought = thought
    player.thoughtHidden = false
    return true
  }

  hideThought(playerId: string, hidden: unknown) {
    const player = this.player(playerId)
    if (!player?.thought || typeof hidden !== 'boolean' || hidden === player.thoughtHidden) return false
    player.thoughtHidden = hidden
    return true
  }

  /** Jakość obrazu na telewizorze. Nie ma wpływu na przebieg gry. */
  setTvQuality(quality: TvQuality) {
    if (!isTvQuality(quality) || quality === this.state.tvQuality) return false
    this.state.tvQuality = quality
    return true
  }

  setTvSound(on: unknown) {
    if (typeof on !== 'boolean' || on === this.state.tvSound) return false
    this.state.tvSound = on
    return true
  }

  play() {
    if (this.state.phase === 'revealed') return this.setMusicAfterReveal(true)
    if (this.state.phase !== 'ready' && this.state.phase !== 'paused') return false
    this.state.phase = 'playing'
    return true
  }

  pause() {
    if (this.state.phase === 'revealed') return this.setMusicAfterReveal(false)
    if (this.state.phase !== 'playing') return false
    this.stopClock()
    this.state.phase = 'paused'
    return true
  }

  /**
   * Zgłoszenie gracza, z telefonu albo wybrane w panelu. Node obsługuje wiadomości po
   * jednej, więc pierwsza zmienia fazę, a każda następna trafia już na zatrzymany zegar.
   */
  buzz(playerId: string) {
    const round = this.round
    if (!round || !this.clockRunning || !this.player(playerId)) return false
    if (round.lockedIds.includes(playerId)) return false
    this.stopClock()
    round.answeringId = playerId
    this.state.phase = 'answering'
    return true
  }

  /** Dobrze: gracz dostaje pozostałe punkty i odsłaniamy odpowiedź. */
  correct() {
    const { round, answering } = this
    if (this.state.phase !== 'answering' || !round || !answering) return false
    const points = pointsAfter(round.elapsedMs)
    answering.score += points
    this.rememberDecision('correct', answering.id, points)
    this.showAnswer({ winnerId: answering.id, points })
    this.state.musicAfterReveal = true
    return true
  }

  /** Źle: gracz jest zablokowany w tej piosence, a muzyka gra dalej. */
  wrong() {
    const { round, answering } = this
    if (this.state.phase !== 'answering' || !round || !answering) return false
    this.rememberDecision('wrong', answering.id, 0)
    round.lockedIds.push(answering.id)
    round.answeringId = null
    this.state.phase = 'playing'
    return true
  }

  /** Nikt nie zgadł. Muzyka gra dalej, jeśli grała. */
  reveal() {
    const { phase } = this.state
    if (phase !== 'playing' && phase !== 'paused') return false
    this.showAnswer({ winnerId: null, points: 0 })
    this.state.musicAfterReveal = phase === 'playing'
    this.state.undo = null
    return true
  }

  /**
   * Wraca do chwili sprzed "Dobrze" albo "Źle": ten sam gracz odpowiada za tyle samo punktów.
   * Punkty odejmujemy, a nie przywracamy starą liczbę, żeby nie skasować ręcznych korekt.
   */
  undo() {
    const { round } = this
    const { undo } = this.state
    const player = this.player(undo?.playerId)
    if (!round || !undo || !player) return false
    this.stopClock()
    player.score -= undo.points
    round.lockedIds = round.lockedIds.filter((id) => id !== player.id)
    round.elapsedMs = undo.elapsedMs
    round.answeringId = player.id
    round.result = null
    this.state.phase = 'answering'
    this.state.undo = null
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

  private wasPlayed(videoId: string) {
    const round = this.state.rounds[videoId]
    const running = this.clockRunning && videoId === this.state.songId
    return !!round && (running || round.elapsedMs > 0 || round.lockedIds.length > 0 || !!round.result)
  }

  private player(id: string | null | undefined) {
    return this.state.players.find((player) => player.id === id)
  }

  private step(by: 1 | -1) {
    const { phase } = this.state
    if (phase === 'lobby' || phase === 'answering' || phase === 'podium') return false
    const song = this.songs[this.songNumber - 1 + by]
    if (!song) return false
    this.load(song)
    return true
  }

  private setMusicAfterReveal(on: boolean) {
    const changed = this.state.musicAfterReveal !== on
    this.state.musicAfterReveal = on
    return changed
  }

  private rememberDecision(kind: Undo['kind'], playerId: string, points: number) {
    this.state.undo = { kind, playerId, points, elapsedMs: this.round!.elapsedMs }
  }

  private showAnswer(result: NonNullable<Round['result']>) {
    this.stopClock()
    this.round!.answeringId = null
    this.round!.result = result
    this.state.phase = 'revealed'
  }

  private stopClock() {
    this.settleClock()
    this.runningSince = null
  }

  /** Ładuje piosenkę. Muzyka zawsze czeka na start. */
  private load(song: CheckedSong | undefined) {
    this.stopClock()
    this.state.songId = song?.videoId ?? null
    this.state.undo = null
    this.state.musicAfterReveal = false
    if (!song) {
      this.state.phase = 'lobby'
      return
    }
    // Piosenka, przy której już byliśmy, wraca w takim stanie, w jakim ją zostawiliśmy.
    const round = (this.state.rounds[song.videoId] ??= newRound(song.startAt))
    this.state.phase = round.result ? 'revealed' : round.elapsedMs > 0 ? 'paused' : 'ready'
  }
}

/** Usuwa zbędne spacje i niewidoczne znaki sterujące. */
export const cleanName = (name: string) =>
  name.normalize('NFC').replace(/\p{Cc}/gu, ' ').replace(/\s+/g, ' ').trim()

export const sameName = (a: string, b: string) => a.toLocaleLowerCase('pl') === b.toLocaleLowerCase('pl')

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

  const player: Player = {
    id: randomUUID(),
    token: randomUUID(),
    name,
    score: 0,
    seat: freeSeat(state.players),
    thought: '',
    thoughtHidden: false,
  }
  state.players.push(player)
  return { ok: true, player }
}
