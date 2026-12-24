import { useEffect, useState } from 'react'
import { Desk } from '../stage/Desk.tsx'
import { Dude } from '../stage/Dude.tsx'
import type { ShotName } from '../stage/CameraRig.tsx'
import { Stage } from '../stage/Stage.tsx'
import { deskPlace } from '../stage/layout.ts'
import type { Quality } from '../stage/theme.ts'

const SHOTS: [ShotName, string][] = [
  ['game', 'Gra'],
  ['close', 'Z bliska'],
  ['hall', 'Cała sala'],
]
const SONGS = 40
const NAMES = ['Grażyna', 'Bartek', 'Ola', 'Krzysztof', 'Zuza', 'Michał', 'Ania', 'Wujek Staszek', 'Kuba']

/** Podgląd sceny na zmyślonych danych. Nie łączy się z grą, więc niczego w niej nie zepsuje. */
export function Preview() {
  const [shot, setShot] = useState<ShotName>('game')
  const [quality, setQuality] = useState<Quality>('high')
  const [playing, setPlaying] = useState(false)
  const [seconds, setSeconds] = useState(0)
  const [song, setSong] = useState(40)
  const [count, setCount] = useState(9)

  useEffect(() => {
    if (!playing) return
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000)
    return () => clearInterval(timer)
  }, [playing])

  return (
    <main className="relative h-dvh overflow-hidden">
      <Stage
        quality={quality}
        shot={shot}
        progress={(song - 1) / SONGS}
        screen={{
          songNumber: song,
          songCount: SONGS,
          points: Math.max(100, 1000 - 40 * seconds),
          seconds,
          note: playing ? 'Muzyka gra' : 'Pauza',
        }}
      >
        {NAMES.slice(0, count).map((name, i) => {
          const { position, turn, scale } = deskPlace(i, count)
          return (
            <group key={name} position={position} rotation-y={turn} scale={scale}>
              <Desk name={name} score={1240 - i * 80} color="#e5383b" />
              <group position={[0, 0, -0.7]}>
                <Dude color="#e5383b" dancing={playing} seed={i} />
              </group>
            </group>
          )
        })}
      </Stage>

      <nav className="absolute bottom-3 left-3 flex flex-wrap items-center gap-2 rounded-lg bg-slate-950/80 p-2 text-sm">
        {SHOTS.map(([name, label]) => (
          <Choice key={name} on={shot === name} onClick={() => setShot(name)}>
            {label}
          </Choice>
        ))}
        <Choice on={playing} onClick={() => setPlaying(!playing)}>
          Muzyka
        </Choice>
        <Choice onClick={() => setSeconds(0)}>1000 pkt</Choice>
        <Choice onClick={() => setSong((song % SONGS) + 1)}>Następna piosenka</Choice>
        <Choice on={count === 9} onClick={() => setCount(count === 9 ? 1 : 9)}>
          9 graczy
        </Choice>
        <Choice on={quality === 'low'} onClick={() => setQuality(quality === 'low' ? 'high' : 'low')}>
          Niska jakość
        </Choice>
        <FrameRate />
      </nav>
    </main>
  )
}

function Choice({ on, ...props }: { on?: boolean; onClick: () => void; children: string }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      className={`rounded px-3 py-1.5 font-bold ${on ? 'bg-amber-400 text-slate-950' : 'bg-slate-700'}`}
      {...props}
    />
  )
}

/** Ile klatek na sekundę naprawdę widać. */
function FrameRate() {
  const [rate, setRate] = useState(0)
  useEffect(() => {
    let frames = 0
    let since = performance.now()
    let request = requestAnimationFrame(function count(now) {
      frames++
      if (now - since >= 1000) {
        setRate(Math.round((frames * 1000) / (now - since)))
        frames = 0
        since = now
      }
      request = requestAnimationFrame(count)
    })
    return () => cancelAnimationFrame(request)
  }, [])
  return <span className="px-2 tabular-nums">{rate} kl./s</span>
}
