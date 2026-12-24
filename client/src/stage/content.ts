import type { TvState } from '../../../shared/types.ts'
import type { ScreenContent } from './drawScreen.ts'

/** Co ma być na dużym ekranie w danej chwili gry. */
export function screenContent(state: TvState | null, showRanking: boolean): ScreenContent {
  if (!state) return { kind: 'title', title: 'Jaka to piosenka?', note: 'Zaraz zaczynamy' }
  const { answer, players } = state

  if (state.phase === 'lobby') {
    return {
      kind: 'title',
      title: 'Jaka to piosenka?',
      note: players.length ? `Graczy: ${players.length}` : 'Zeskanuj kod i wpisz imię',
    }
  }
  if (state.phase === 'podium') {
    // Imiona i punkty wszystkich są na podium i pulpitach, a postacie i tak zasłaniają środek ekranu.
    return showRanking ? { kind: 'year' } : { kind: 'title', title: 'Koniec gry!', note: 'Kto dziś wygrał?' }
  }
  if (answer) {
    if (!showRanking || players.length === 0) return { kind: 'answer', answer }
    return {
      kind: 'ranking',
      left: `${answer.artist}: ${answer.title}`,
      right: answer.winner ? `${answer.winner} +${answer.points}` : 'Nikt nie zgadł',
      players,
    }
  }
  return {
    kind: 'round',
    songNumber: state.songNumber,
    songCount: state.songCount,
    points: state.points,
    seconds: state.seconds,
    note: note(state),
    answering: state.answering,
  }
}

function note({ phase, running }: TvState) {
  if (phase === 'ready') return 'Uwaga…'
  if (phase === 'paused') return 'Pauza'
  return running ? 'Muzyka gra' : 'Wczytywanie…'
}

/** Ostatnia piosenka kończy się minutę przed północą. Dwunasta wybija dopiero w finale. */
const LAST_MINUTE = 59 / 60

/** Wskazówki zegara: 0 to 23:00, 1 to północ. Odsłonięta piosenka już się liczy. */
export function clockProgress(state: TvState | null) {
  if (!state || state.phase === 'lobby' || !state.songCount) return 0
  if (state.phase === 'podium') return 1
  return ((state.songNumber - (state.answer ? 0 : 1)) / state.songCount) * LAST_MINUTE
}
