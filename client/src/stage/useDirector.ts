import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { TvState } from '../../../shared/types.ts'
import { changesAfter, direct, EMPTY_SCENE, skipTo, stepAt, type Step } from './director.ts'

/** Prowadzi scenę na podstawie stanu gry. */
export function useDirector(state: TvState | null, connected: boolean) {
  const [scene, setScene] = useState(EMPTY_SCENE)
  const previous = useRef<TvState | null>(null)
  const [, refresh] = useState(0)

  useEffect(() => {
    // Po powrocie połączenia nie odgrywamy tego, co nas ominęło.
    if (!connected) previous.current = null
  }, [connected])

  // Layout: scena zmienia się w tej samej klatce co stan, bez mignięcia starym ujęciem.
  useLayoutEffect(() => {
    const before = previous.current
    previous.current = state
    setScene((current) => direct(current, before, state, performance.now()))
  }, [state])

  const now = performance.now()
  useEffect(() => {
    const next = Math.min(...changesAfter(scene, now))
    if (next === Infinity) return
    const timer = setTimeout(() => refresh((n) => n + 1), next - now + 5)
    return () => clearTimeout(timer)
  })

  const skip = useCallback(() => setScene((current) => skipTo(current, performance.now())), [])
  return { scene, now, step: stepAt(scene.cue, now) ?? usualStep(state), skip }
}

/** Ujęcie, gdy żaden scenariusz akurat nie trwa. */
function usualStep(state: TvState | null): Step {
  const empty = !state || (state.phase === 'lobby' && state.players.length === 0)
  const shot = empty ? 'hall' : state.phase === 'podium' ? 'podium' : state.phase === 'answering' ? 'player' : 'game'
  return { shot, screen: 'ranking', ms: Infinity }
}
