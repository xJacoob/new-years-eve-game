import { randomUUID } from 'node:crypto'

// Zasady gry bez sieci i bez plików. Dzięki temu łatwo je testować.

export type Player = {
  /** Publiczny identyfikator, który mogą widzieć wszystkie ekrany. */
  id: string
  /** Tajny klucz. Zna go tylko telefon gracza i po nim serwer go rozpoznaje. */
  token: string
  name: string
  score: number
}

/** Wszystko, co zapisujemy na dysk. */
export type GameState = {
  version: 1
  players: Player[]
}

export type JoinResult = { ok: true; player: Player } | { ok: false; error: string }

export const MAX_NAME_LENGTH = 20

export const newGame = (): GameState => ({ version: 1, players: [] })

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
