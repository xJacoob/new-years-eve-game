import { useCallback, useEffect, useState } from 'react'
import type { JoinInfo, TvEvents, TvState } from '../../../shared/types.ts'
import { Show } from '../stage/Show.tsx'
import { useSocket } from '../useSocket.ts'
import { WhenBroken } from '../WhenBroken.tsx'
import { TvSimple } from './TvSimple.tsx'

/** Telewizor 3D. Gdy scena nie może działać, sam przechodzi na prosty telewizor. */
export function Tv() {
  const [failed, setFailed] = useState(() => !canDraw3d())
  const onLost = useCallback(() => setFailed(true), [])
  if (failed) return <TvSimple />
  return (
    <WhenBroken show={<TvSimple />}>
      <LiveShow onLost={onLost} />
    </WhenBroken>
  )
}

function LiveShow({ onLost }: { onLost: () => void }) {
  const { socket, connected } = useSocket<TvEvents>('/tv')
  const [join, setJoin] = useState<JoinInfo | null>(null)
  const [state, setState] = useState<TvState | null>(null)
  /** Rośnie przy każdym "Pomiń animację". */
  const [skips, setSkips] = useState(0)

  useEffect(() => {
    socket.on('join', setJoin)
    const onSkip = () => setSkips((count) => count + 1)
    socket.on('state', setState)
    socket.on('skipAnimation', onSkip)
    return () => {
      socket.off('join', setJoin)
      socket.off('state', setState)
      socket.off('skipAnimation', onSkip)
    }
  }, [socket])

  return <Show state={state} join={join} connected={connected} skips={skips} onLost={onLost} />
}

function canDraw3d() {
  const context = document.createElement('canvas').getContext('webgl2')
  // Przeglądarka ma ograniczoną liczbę takich płócien, więc próbne od razu oddajemy.
  context?.getExtension('WEBGL_lose_context')?.loseContext()
  return context !== null
}
