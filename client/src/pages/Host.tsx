import { useEffect, useState, type ButtonHTMLAttributes } from 'react'
import type { HostEvents, HostRequests, HostState } from '../../../shared/types.ts'
import { ConnectionBadge } from '../ConnectionBadge.tsx'
import { PlayerList } from '../PlayerList.tsx'
import { useSocket } from '../useSocket.ts'
import { useMusic } from '../youtube/useMusic.ts'

export function Host() {
  const { socket, connected } = useSocket<HostEvents, HostRequests>('/host')
  const [state, setState] = useState<HostState | null>(null)
  const [replaced, setReplaced] = useState(false)

  useEffect(() => {
    const onReplaced = () => setReplaced(true)
    socket.on('state', setState)
    socket.on('replaced', onReplaced)
    return () => {
      socket.off('state', setState)
      socket.off('replaced', onReplaced)
    }
  }, [socket])

  const music = useMusic({
    song: state?.song ?? null,
    // Bez serwera nikt nie może się zgłosić, więc muzyka też staje.
    phase: connected ? state?.phase : 'paused',
    onPlay: () => socket.emit('play'),
    onPause: () => socket.emit('pause'),
    // volatile: meldunku, który nie mógł wyjść od razu, nie wysyłamy z opóźnieniem.
    onReport: (report) => socket.volatile.emit('report', report),
  })

  const playing = state?.phase === 'playing'
  const inLobby = !state || state.phase === 'lobby'

  return (
    <main className="mx-auto flex max-w-6xl flex-col gap-4 p-6">
      <header className="flex items-baseline justify-between gap-4">
        <h1 className="text-2xl font-bold">Panel prowadzącego</h1>
        {!replaced && <ConnectionBadge connected={connected} />}
      </header>

      {replaced && (
        <Warning title="Panel jest otwarty w innym oknie">
          <p>Steruje tylko jedno okno naraz.</p>
          <Button
            onClick={() => {
              setReplaced(false)
              socket.connect()
            }}
          >
            Steruj z tego okna
          </Button>
        </Warning>
      )}

      {state && state.problems.length > 0 && (
        <Warning title="Do poprawy w songs.ts">
          <ul className="list-disc pl-5">
            {state.problems.map((problem) => (
              <li key={problem}>{problem}</li>
            ))}
          </ul>
        </Warning>
      )}

      <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
        <section className="flex min-w-0 flex-col gap-4">
          {inLobby ? (
            <div>
              <p className="text-lg">Poczekalnia. Piosenki na liście: {state?.songCount ?? '…'}</p>
              <p className="text-slate-300">Gdy wszyscy dołączą, rozpocznij grę.</p>
            </div>
          ) : (
            <div>
              <p className="text-slate-300">
                Piosenka {state.songNumber}/{state.songCount}
              </p>
              <h2 className="text-3xl font-bold break-words">{state.song?.title}</h2>
              <p className="text-xl">{state.song?.artist}</p>
            </div>
          )}

          {/* Na odtwarzaczu nic nie może leżeć. Tego wymaga YouTube. */}
          <div
            ref={music.container}
            className="aspect-video min-h-[270px] w-full max-w-3xl bg-black"
          />

          {music.error && <Warning title={music.error} />}
          {music.hint && !music.error && (
            <Warning
              title={
                music.hint === 'blocked'
                  ? 'Przeglądarka zablokowała dźwięk'
                  : 'Muzyka jeszcze nie ruszyła'
              }
            >
              <p>
                {music.hint === 'stuck' && 'Może trwa reklama albo film się ładuje. Jeśli nie: '}
                Kliknij odtwarzanie w samym odtwarzaczu. W Safari ustaw też na stałe: Safari →
                Ustawienia → Witryny → Autoodtwarzanie → localhost → Zezwalaj na całe
                autoodtwarzanie.
              </p>
            </Warning>
          )}

          {inLobby ? (
            <Button
              primary
              disabled={!connected || !state?.songCount}
              onClick={() => socket.emit('start')}
            >
              Rozpocznij grę
            </Button>
          ) : (
            <div className="flex flex-wrap gap-2">
              <Button
                primary
                disabled={!connected || !music.ready}
                onClick={() => {
                  if (!playing) music.playNow()
                  socket.emit(playing ? 'pause' : 'play')
                }}
              >
                {playing ? 'Stop' : 'Start'}
              </Button>
              {[-10, -5, 5, 10].map((seconds) => (
                <Button
                  key={seconds}
                  disabled={!connected || !music.ready}
                  onClick={() => music.seekBy(seconds)}
                >
                  {seconds > 0 ? '+' : '−'}
                  {Math.abs(seconds)} s
                </Button>
              ))}
            </div>
          )}
        </section>

        <aside className="flex min-w-0 flex-col gap-4">
          {!inLobby && (
            <div className="rounded-lg bg-slate-800 p-4">
              <p className="text-5xl font-bold tabular-nums">{state.points} pkt</p>
              <p className="text-slate-300 tabular-nums">
                {state.seconds} s grania · {state.running ? 'punkty spadają' : 'punkty stoją'}
              </p>
            </div>
          )}
          <h2 className="text-xl font-bold">Gracze ({state?.players.length ?? 0})</h2>
          <PlayerList players={state?.players ?? []} />
        </aside>
      </div>
    </main>
  )
}

function Button({
  primary,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { primary?: boolean }) {
  return (
    <button
      type="button"
      {...props}
      className={`min-w-20 rounded-lg px-5 py-3 text-lg font-bold disabled:opacity-40 ${
        primary ? 'bg-emerald-600' : 'bg-slate-700'
      }`}
    />
  )
}

function Warning({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <section role="alert" className="flex flex-col items-start gap-2 rounded-lg border border-amber-400 p-4">
      <h2 className="font-bold text-amber-400">{title}</h2>
      {children}
    </section>
  )
}
