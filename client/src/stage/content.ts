import { useEffect, useState } from 'react'
import type { TvState } from '../../../shared/types.ts'
import type { ScreenContent } from './drawScreen.ts'

/** Tyle widać samą odpowiedź, zanim obok pojawi się ranking. */
const ANSWER_MS = 6000

/** Co ma być na dużym ekranie w danej chwili gry. */
export function useScreenContent(state: TvState | null): ScreenContent {
  const revealed = state?.answer ? state.songNumber : null
  // Po odświeżeniu strony w trakcie odpowiedzi od razu pokazujemy ranking.
  const [ranked, setRanked] = useState(revealed)
  useEffect(() => {
    if (revealed === null) {
      setRanked(null)
      return
    }
    const timer = setTimeout(() => setRanked(revealed), ANSWER_MS)
    return () => clearTimeout(timer)
  }, [revealed])
  return screenContent(state, revealed !== null && ranked === revealed)
}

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
    const winners = players.filter((player) => player.place === 1).map((player) => player.name)
    return { kind: 'ranking', left: 'Koniec gry!', right: `Wygrywa ${winners.join(' i ')}`, players }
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

/** Wskazówki zegara: 0 to 23:00, 1 to północ. Odsłonięta piosenka już się liczy. */
export function clockProgress(state: TvState | null) {
  if (!state || state.phase === 'lobby' || !state.songCount) return 0
  if (state.phase === 'podium') return 1
  return (state.songNumber - (state.answer ? 0 : 1)) / state.songCount
}
