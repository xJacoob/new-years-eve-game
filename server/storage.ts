import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import type { Phase } from '../shared/types.ts'
import { freeSeat, isTvQuality, newGame, newRound, type GameState, type Player } from './game.ts'

/** Wczytuje zapisaną grę. Gdy pliku nie ma, zaczyna nową. */
export function loadGame(file: string): GameState {
  if (!existsSync(file)) return newGame()
  try {
    const data: unknown = JSON.parse(readFileSync(file, 'utf8'))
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
    throw new Error('nieznany format')
  } catch (error) {
    // Nie kasujemy uszkodzonego pliku. Odkładamy go na bok, żeby dało się go odratować.
    const backup = `${file}.uszkodzony-${Date.now()}`
    renameSync(file, backup)
    console.error(`  ! Nie udało się wczytać zapisu gry (${(error as Error).message}).`)
    console.error(`  ! Zaczynam nową grę, a stary plik jest tutaj: ${backup}`)
    return newGame()
  }
}

/**
 * Zapisuje grę. Najpierw do pliku obok, potem podmiana nazwy. Podmiana jest
 * natychmiastowa, więc awaria w połowie zapisu nie zniszczy poprzedniego stanu.
 */
export function saveGame(file: string, state: GameState) {
  mkdirSync(path.dirname(file), { recursive: true })
  const temporary = `${file}.tmp`
  writeFileSync(temporary, JSON.stringify(state, null, 2))
  renameSync(temporary, file)
}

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
