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
    musicOn: connected && !!state?.musicOn,
    mayPlay: connected && !!state && !['lobby', 'answering'].includes(state.phase),
    onPlay: () => socket.emit('play'),
    onPause: () => socket.emit('pause'),
    // volatile: meldunku, który nie mógł wyjść od razu, nie wysyłamy z opóźnieniem.
    onReport: (report) => socket.volatile.emit('report', report),
  })

  const playing = !!state?.musicOn
  const inLobby = !state || state.phase === 'lobby'
  const answering = state?.phase === 'answering'
  const everyoneLocked =
    state?.phase === 'playing' && state.players.length > 0 && state.players.every((p) => p.locked)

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
                disabled={!connected || !music.ready || answering}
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

          {!inLobby && (
            <div className="flex flex-col gap-3 rounded-lg bg-slate-800 p-4">
              <p className="text-2xl font-bold" aria-live="polite">
                {describe(state)}
              </p>
              {everyoneLocked && (
                <p className="text-amber-400">Wszyscy są zablokowani. Możesz pokazać odpowiedź.</p>
              )}
              <div className="flex flex-wrap gap-2">
                <Button
                  primary
                  disabled={!connected || !answering}
                  onClick={() => {
                    music.playNow()
                    socket.emit('correct')
                  }}
                >
                  Dobrze
                </Button>
                <Button
                  danger
                  disabled={!connected || !answering}
                  onClick={() => {
                    music.playNow()
                    socket.emit('wrong')
                  }}
                >
                  Źle
                </Button>
                <Button
                  disabled={!connected || !['playing', 'paused'].includes(state.phase)}
                  onClick={() => socket.emit('reveal')}
                >
                  Pokaż odpowiedź
                </Button>
                <Button disabled={!connected || !state.undo} onClick={() => socket.emit('undo')}>
                  Cofnij ostatnią decyzję
                  {state.undo &&
                    ` (${state.undo.kind === 'correct' ? 'Dobrze' : 'Źle'}: ${state.undo.name})`}
                </Button>
              </div>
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
          {!inLobby && (
            <p className="text-slate-300">
              Komuś nie działa telefon? Gdy muzyka gra, kliknij przy nim „Odpowiada”.
            </p>
          )}
          <PlayerList
            players={state?.players ?? []}
            answering={state?.answering}
            action={
              inLobby
                ? undefined
                : (player) => (
                    <button
                      type="button"
                      disabled={!connected || !state.running || player.locked}
                      onClick={() => socket.emit('pick', player.id)}
                      className="shrink-0 rounded bg-slate-600 px-3 py-1 text-base font-bold disabled:opacity-40"
                    >
                      Odpowiada
                    </button>
                  )
            }
          />
        </aside>
      </div>
    </main>
  )
}

function describe({ phase, answering, points, answer, running }: HostState) {
  switch (phase) {
    case 'ready':
      return 'Piosenka czeka na start'
    case 'paused':
      return 'Pauza'
    case 'answering':
      return `Odpowiada ${answering}. Gra o ${points} pkt`
    case 'revealed':
      return answer?.winner
        ? `Dobra odpowiedź. ${answer.winner}: +${answer.points} pkt`
        : 'Odpowiedź odsłonięta, nikt nie dostał punktów'
    default:
      return running ? 'Muzyka gra, czekamy na zgłoszenie' : 'Wczytywanie muzyki…'
  }
}

function Button({
  primary,
  danger,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { primary?: boolean; danger?: boolean }) {
  return (
    <button
      type="button"
      {...props}
      className={`min-w-20 rounded-lg px-5 py-3 text-lg font-bold disabled:opacity-40 ${
        primary ? 'bg-emerald-600' : danger ? 'bg-red-700' : 'bg-slate-600'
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
