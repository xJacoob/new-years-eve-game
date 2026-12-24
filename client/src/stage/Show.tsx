import { useState } from 'react'
import type { JoinInfo, TvState } from '../../../shared/types.ts'
import type { ShotName } from './CameraRig.tsx'
import { FAMILY } from './canvas.ts'
import { clockProgress, useScreenContent } from './content.ts'
import { Players } from './Players.tsx'
import { Stage } from './Stage.tsx'

type Props = {
  /** null: jeszcze nie ma połączenia z serwerem. */
  state: TvState | null
  join: JoinInfo | null
  connected: boolean
  /** Ujęcie wybrane w podglądzie. Zwykle kamera wybiera sama. */
  shot?: ShotName
  onLost?: () => void
}

/** Cały telewizor 3D dla danego stanu gry. Ten sam w grze i w podglądzie. */
export function Show({ state, join, connected, shot, onLost }: Props) {
  const screen = useScreenContent(state)
  const [slow, setSlow] = useState(false)
  const chosen = state?.quality ?? 'auto'
  const quality = chosen === 'auto' ? (slow ? 'low' : 'high') : chosen
  const lobby = !state || state.phase === 'lobby'
  const empty = lobby && !state?.players.length

  return (
    <div className="relative h-dvh overflow-hidden" style={{ fontFamily: `"${FAMILY}", sans-serif` }}>
      <Stage
        quality={quality}
        shot={shot ?? (empty ? 'hall' : 'game')}
        screen={screen}
        progress={clockProgress(state)}
        onLost={onLost}
        onSlow={() => setSlow(true)}
      >
        {state && <Players state={state} />}
      </Stage>
      {join && state?.phase !== 'podium' && <JoinCard join={join} large={lobby} />}
      {!connected && (
        <p
          role="status"
          className="absolute top-4 right-4 rounded-xl bg-[#e9a92f] px-5 py-2 text-3xl font-bold text-[#070d2b]"
        >
          Łączenie z serwerem…
        </p>
      )}
    </div>
  )
}

/** Kod QR nad sceną, w lewym górnym rogu. Wielkość zależy od okna, więc 4K niczego nie zmniejszy. */
function JoinCard({ join, large }: { join: JoinInfo; large: boolean }) {
  return (
    <aside
      className="absolute top-[2vh] left-[2vh] rounded-[1.4vh] bg-[#fff8e7] text-center text-[#070d2b]"
      style={{ width: large ? '40vh' : '15vh', padding: large ? '1.4vh' : '0.7vh' }}
    >
      <img src={join.qr} alt={`Kod QR do ${join.url}`} className="w-full" />
      {large && <p style={{ fontSize: '3.4vh', lineHeight: 1.1 }}>Zeskanuj telefonem albo wpisz</p>}
      <p className="font-extrabold" style={{ fontSize: large ? '4.6vh' : '1.85vh', lineHeight: 1.15 }}>
        {join.url.replace('http://', '')}
      </p>
    </aside>
  )
}
