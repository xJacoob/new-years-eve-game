import { useEffect, useMemo, useState } from 'react'
import type { Phase, PublicPlayer, TvState } from '../../../shared/types.ts'
import type { ShotName } from '../stage/director.ts'
import { Show } from '../stage/Show.tsx'

const SHOTS: [ShotName | undefined, string][] = [
  [undefined, 'Kamera sama'],
  ['player', 'Z bliska'],
  ['winner', 'Zwycięzca'],
  ['crowd', 'Publiczność'],
  ['clock', 'Zegar'],
  ['podium', 'Podium'],
  ['hall', 'Cała sala'],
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
const THOUGHTS = [
  'Kto nie skacze, ten nie śpiewa',
  'Mamo, jestem w telewizji!',
  'Wiedziałam!',
  'Refren znam, tytułu nie',
  'Oddajcie sałatkę',
  'Zaraz się rozkręcę',
  '2027 będzie nasz',
  'Za moich czasów to była muzyka',
  'DJ, głośniej!',
]
const LONG_THOUGHTS = [
  'Zażółć gęślą jaźń i śpiewaj do północy!!',
  'Sałatka jarzynowa lepsza niż ten refren!',
  'Kto zgasił światło w kuchni? Przyznać si',
  'Tańczę, śpiewam i zgaduję wszystko naraz',
  'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW',
  'Nie znam tytułu, ale znam całą choreogra',
  'Niech żyje bal, szampan i dobra muzyka!!',
  'Wujek śpiewał to na weselu w 1987 roku!!',
  'Poproszę piosenkę, którą naprawdę znam!!',
]
const SCORES = [1240, 3960, 0, 12480, 1240, 880, -200, 5200, 2080]
/** Remisy: dwie osoby na pierwszym miejscu i trzy na trzecim. */
const TIED = [5000, 2000, 800, 5000, 2000, 2000, 600, 400, 0]
const SONGS = 40

/** Zmyślona gra. Przyciski robią z nią to samo, co panel z prawdziwą. */
type Fake = {
  phase: Phase
  /** Gracz, którego dotyczą przyciski. */
  chosen: number
  locked: number[]
  winner: number | null
  song: number
  seconds: number
  musicOn: boolean
}
const START: Fake = { phase: 'ready', chosen: 3, locked: [], winner: null, song: 7, seconds: 0, musicOn: false }

/** Podgląd sceny na zmyślonych danych. Nie łączy się z grą, więc niczego w niej nie zepsuje. */
export function Preview() {
  const [game, setGame] = useState(START)
  const [shot, setShot] = useState<ShotName>()
  const [count, setCount] = useState(9)
  const [longNames, setLongNames] = useState(false)
  const [tied, setTied] = useState(false)
  const [offline, setOffline] = useState(false)
  const [thoughts, setThoughts] = useState<'krótkie' | 'długie' | 'brak'>('krótkie')
  const [sound, setSound] = useState(false)
  const [low, setLow] = useState(false)
  const [skips, setSkips] = useState(0)
  const change = (part: Partial<Fake>) => setGame((old) => ({ ...old, ...part }))
  const { phase, chosen, locked, winner, song, seconds, musicOn } = game
  const names = Array.from({ length: count }, (_, i) => (longNames ? LONG : SHORT)[i] ?? `Gracz ${i + 1}`)

  useEffect(() => {
    if (phase !== 'playing') return
    const timer = setInterval(() => setGame((old) => ({ ...old, seconds: old.seconds + 1 })), 1000)
    return () => clearInterval(timer)
  }, [phase])

  const points = Math.max(100, 1000 - 40 * seconds)
  const state = useMemo((): TvState => {
    const people = names.map((name, i) => ({
      id: String(i),
      name,
      score: ((tied ? TIED : SCORES)[i] ?? i * 40) + (phase === 'revealed' && winner === i ? points : 0),
      seat: i,
      connected: !(offline && i === 5),
      locked: locked.includes(i),
      thought: thoughts === 'brak' ? null : ((thoughts === 'długie' ? LONG_THOUGHTS : THOUGHTS)[i] ?? null),
    }))
    const players: PublicPlayer[] = people
      .map((player) => ({ ...player, place: people.filter((other) => other.score > player.score).length + 1 }))
      .sort((a, b) => b.score - a.score)
    return {
      phase,
      songNumber: song,
      songCount: SONGS,
      points,
      seconds,
      running: phase === 'playing',
      musicOn,
      answering: phase === 'answering' ? (names[chosen] ?? null) : null,
      answer:
        phase === 'revealed'
          ? {
              title: 'Zmyślony przebój na podgląd',
              artist: 'Zespół Testowy',
              cover: COVER,
              winner: winner === null ? null : (names[winner] ?? null),
              points: winner === null ? 0 : points,
            }
          : null,
      players,
      quality: low ? 'low' : 'high',
      sound,
    }
  }, [game, tied, count, longNames, offline, low, thoughts, sound])

  /** Zdarzenia z gry. "Dobrze" i "Źle" wymagają zgłoszenia, więc podgląd dodaje je sam. */
  const buzz = () => change({ phase: 'answering', winner: null, locked: locked.filter((i) => i !== chosen) })
  const judge = (part: Partial<Fake>) => {
    buzz()
    setTimeout(() => change(part), 60)
  }
  const nextSong = () => change({ ...START, song: (song % SONGS) + 1, chosen })

  return (
    <main className="relative">
      <Show state={state} join={null} connected shot={shot} skips={skips} />
      <nav className="absolute inset-x-3 top-3 flex flex-wrap items-center gap-1.5 rounded-lg bg-slate-950/70 p-2 text-sm opacity-90">
        <Choice onClick={() => change({ chosen: (chosen + 1) % Math.max(1, count) })}>
          {`Gracz: ${names[chosen] ?? '–'} ▸`}
        </Choice>
        <Choice onClick={buzz}>Zgłoszenie</Choice>
        <Choice onClick={() => judge({ phase: 'revealed', winner: chosen, musicOn: true })}>Dobrze</Choice>
        <Choice onClick={() => judge({ phase: 'playing', locked: [...new Set([...locked, chosen])], musicOn: true })}>
          Źle
        </Choice>
        <Choice onClick={buzz}>Cofnij</Choice>
        <Choice onClick={() => change({ phase: 'revealed', winner: null, musicOn: true })}>Nikt nie zgadł</Choice>
        <Choice onClick={() => setSkips(skips + 1)}>Pomiń animację</Choice>
        <Divider />
        <Choice onClick={() => change({ ...START, phase: 'lobby', chosen })}>Poczekalnia</Choice>
        <Choice on={phase === 'playing'} onClick={() => change({ phase: 'playing', winner: null, musicOn: true })}>
          Muzyka gra
        </Choice>
        <Choice onClick={nextSong}>Następna piosenka</Choice>
        <Choice onClick={() => change({ phase: 'podium', musicOn: false })}>Koniec gry</Choice>
        <Divider />
        {SHOTS.map(([name, label]) => (
          <Choice key={label} on={shot === name} onClick={() => setShot(name)}>
            {label}
          </Choice>
        ))}
        <Divider />
        <Choice onClick={() => setCount(Math.max(0, count - 1))}>− gracz</Choice>
        <Choice onClick={() => setCount(Math.min(12, count + 1))}>+ gracz</Choice>
        <Choice on={longNames} onClick={() => setLongNames(!longNames)}>
          Długie imiona
        </Choice>
        {(['krótkie', 'długie', 'brak'] as const).map((kind) => (
          <Choice key={kind} on={thoughts === kind} onClick={() => setThoughts(kind)}>
            {{ krótkie: 'Zwykłe zdania', długie: '9 zdań po 40 znaków', brak: 'Bez zdań' }[kind]}
          </Choice>
        ))}
        <Choice on={tied} onClick={() => setTied(!tied)}>
          Remisy
        </Choice>
        <Choice on={offline} onClick={() => setOffline(!offline)}>
          Rozłączony
        </Choice>
        <Choice on={low} onClick={() => setLow(!low)}>
          Niska jakość
        </Choice>
        <Choice on={sound} onClick={() => setSound(!sound)}>
          Dźwięki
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

const Divider = () => <span className="mx-1 text-slate-500">|</span>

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
