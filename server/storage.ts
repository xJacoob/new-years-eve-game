import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { newGame, type GameState } from './game.ts'

/** Wczytuje zapisaną grę. Gdy pliku nie ma, zaczyna nową. */
export function loadGame(file: string): GameState {
  if (!existsSync(file)) return newGame()
  try {
    const data: unknown = JSON.parse(readFileSync(file, 'utf8'))
    if (isGameState(data)) return data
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
    )
  )
}
