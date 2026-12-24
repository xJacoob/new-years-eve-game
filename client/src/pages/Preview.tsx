import { useEffect, useMemo, useState } from 'react'
import type { Phase, PublicPlayer, TvState } from '../../../shared/types.ts'
import type { ShotName } from '../stage/CameraRig.tsx'
import { Show } from '../stage/Show.tsx'

const SHOTS: [ShotName | undefined, string][] = [
  [undefined, 'Kamera sama'],
  ['close', 'Z bliska'],
  ['hall', 'Cała sala'],
]
const PHASES: [Phase, string][] = [
  ['lobby', 'Poczekalnia'],
  ['ready', 'Przed startem'],
  ['playing', 'Muzyka gra'],
  ['answering', 'Odpowiada'],
  ['revealed', 'Odpowiedź'],
  ['podium', 'Koniec gry'],
]
const SHORT = ['Grażyna', 'Bartek', 'Ola', 'Krzysztof', 'Zuza', 'Michał', 'Ania', 'Wujek Staszek', 'Kuba']
const LONG = [
  'Maksymilian Wielki 1',
  'Aleksandrowiczówna12',
  'Ciocia Grażynka z Ło',
  'Krzysztof Jarzyna ze',
  'Zuzanna Żółć-Gęślowa',
  'Michał Śrubokręt III',
  'Babcia Ania i Dziadu',
  'Wujek Staszek Kowal.',
  'WWWWWWWWWWWWWWWWWWWW',
]
const SCORES = [1240, 3960, 0, 12480, 1240, 880, -200, 5200, 2080]

/** Podgląd sceny na zmyślonych danych. Nie łączy się z grą, więc niczego w niej nie zepsuje. */
export function Preview() {
  const [shot, setShot] = useState<ShotName>()
  const [phase, setPhase] = useState<Phase>('ready')
  const [count, setCount] = useState(9)
  const [seconds, setSeconds] = useState(0)
  const [song, setSong] = useState(7)
  const [longNames, setLongNames] = useState(false)
  const [locked, setLocked] = useState(false)
  const [offline, setOffline] = useState(false)
  const [low, setLow] = useState(false)

  useEffect(() => {
    if (phase !== 'playing') return
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000)
    return () => clearInterval(timer)
  }, [phase])

  const state = useMemo((): TvState => {
    const names = longNames ? LONG : SHORT
    const people = Array.from({ length: count }, (_, i) => ({
      id: String(i),
      name: names[i] ?? `Gracz ${i + 1}`,
      score: SCORES[i] ?? i * 40,
      seat: i,
      connected: !(offline && i === 5),
      locked: locked && (i === 2 || i === 7) && phase !== 'lobby',
    }))
    const players: PublicPlayer[] = people
      .map((player) => ({ ...player, place: people.filter((other) => other.score > player.score).length + 1 }))
      .sort((a, b) => b.score - a.score)
    const points = Math.max(100, 1000 - 40 * seconds)
    const chosen = names[Math.min(3, count - 1)] ?? null
    return {
      phase,
      songNumber: song,
      songCount: 40,
      points,
      seconds,
      running: phase === 'playing',
      musicOn: phase === 'playing' || phase === 'revealed',
      answering: phase === 'answering' ? chosen : null,
      answer:
        phase === 'revealed'
          ? { title: 'Zmyślony przebój na podgląd', artist: 'Zespół Testowy', cover: COVER, winner: chosen, points }
          : null,
      players,
      quality: low ? 'low' : 'high',
    }
  }, [phase, count, seconds, song, longNames, locked, offline, low])

  return (
    <main className="relative">
      <Show state={state} join={null} connected shot={shot} />
      <nav className="absolute inset-x-3 bottom-3 flex flex-wrap items-center gap-1.5 rounded-lg bg-slate-950/80 p-2 text-sm">
        {PHASES.map(([name, label]) => (
          <Choice key={name} on={phase === name} onClick={() => setPhase(name)}>
            {label}
          </Choice>
        ))}
        <span className="mx-1 text-slate-500">|</span>
        {SHOTS.map(([name, label]) => (
          <Choice key={label} on={shot === name} onClick={() => setShot(name)}>
            {label}
          </Choice>
        ))}
        <span className="mx-1 text-slate-500">|</span>
        <Choice onClick={() => setCount(Math.max(0, count - 1))}>− gracz</Choice>
        <Choice onClick={() => setCount(Math.min(12, count + 1))}>+ gracz</Choice>
        <Choice on={longNames} onClick={() => setLongNames(!longNames)}>
          Długie imiona
        </Choice>
        <Choice on={locked} onClick={() => setLocked(!locked)}>
          Zablokowani
        </Choice>
        <Choice on={offline} onClick={() => setOffline(!offline)}>
          Rozłączony
        </Choice>
        <span className="mx-1 text-slate-500">|</span>
        <Choice onClick={() => setSeconds(0)}>1000 pkt</Choice>
        <Choice onClick={() => setSong((song % 40) + 1)}>Następna piosenka</Choice>
        <Choice on={low} onClick={() => setLow(!low)}>
          Niska jakość
        </Choice>
        <FrameRate />
      </nav>
    </main>
  )
}

/** Zmyślona okładka, narysowana w kodzie. */
const COVER = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="480" height="360"><rect width="480" height="360" fill="#7a1f5c"/><circle cx="240" cy="180" r="110" fill="#111"/><circle cx="240" cy="180" r="38" fill="#e9a92f"/></svg>',
)}`

function Choice({ on, ...props }: { on?: boolean; onClick: () => void; children: string | string[] }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      className={`rounded px-2.5 py-1.5 font-bold ${on ? 'bg-amber-400 text-slate-950' : 'bg-slate-700'}`}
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
  return <span id="fps" className="px-2 tabular-nums">{rate} kl./s</span>
}
