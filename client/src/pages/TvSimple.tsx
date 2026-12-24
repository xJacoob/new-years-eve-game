import { useEffect, useState } from 'react'
import type { Answer, JoinInfo, TvEvents, TvState } from '../../../shared/types.ts'
import { ConnectionBadge } from '../ConnectionBadge.tsx'
import { Podium } from '../Podium.tsx'
import { PlayerList } from '../PlayerList.tsx'
import { useSocket } from '../useSocket.ts'

/** Prosty telewizor bez 3D: zapas pod /tv-prosty i na wypadek, gdyby scena nie ruszyła. */
export function TvSimple() {
  const { socket, connected } = useSocket<TvEvents>('/tv')
  const [join, setJoin] = useState<JoinInfo | null>(null)
  const [state, setState] = useState<TvState | null>(null)

  useEffect(() => {
    socket.on('join', setJoin)
    socket.on('state', setState)
    return () => {
      socket.off('join', setJoin)
      socket.off('state', setState)
    }
  }, [socket])

  const players = state?.players ?? []
  const ranked = !!state?.answer || state?.phase === 'podium'

  return (
    <main className="grid min-h-dvh grid-cols-2 items-center gap-12 p-10">
      {!state || state.phase === 'lobby' ? (
        <section className="flex flex-col items-center gap-5 text-center">
          <h1 className="text-5xl font-bold">Jaka to piosenka?</h1>
          {join && (
            <>
              <p className="text-2xl text-slate-300">Zeskanuj kod albo wpisz adres w telefonie</p>
              <img src={join.qr} alt={`Kod QR do ${join.url}`} className="w-80 rounded-lg" />
              <p className="text-4xl font-bold">{shortUrl(join)}</p>
            </>
          )}
          <ConnectionBadge connected={connected} />
        </section>
      ) : state.phase === 'podium' ? (
        <Podium players={players} />
      ) : (
        <section className="flex min-w-0 flex-col gap-6">
          <p className="text-3xl font-bold">
            Piosenka {state.songNumber}/{state.songCount}
          </p>
          {state.answer ? <RevealedSong answer={state.answer} /> : <HiddenSong />}
          <div className={`flex items-end justify-between gap-6 ${state.answer ? 'hidden' : ''}`}>
            <div className="min-w-0">
              <p className="text-[9rem] leading-none font-bold tabular-nums">{state.points}</p>
              {state.answering ? (
                <p className="text-4xl font-bold break-words text-emerald-400">
                  {state.answering} gra o {state.points} punktów
                </p>
              ) : (
                <p className="text-3xl text-slate-300">punktów do zdobycia</p>
              )}
            </div>
            <div className="shrink-0 text-right">
              <p className="text-6xl font-bold tabular-nums">{state.seconds} s</p>
              <p className="text-2xl text-slate-300">{describe(state)}</p>
            </div>
          </div>
          {join && (
            <div className="flex items-center gap-4">
              <img src={join.qr} alt={`Kod QR do ${join.url}`} className="w-28 rounded" />
              <div>
                <p className="text-xl text-slate-300">Dołącz telefonem</p>
                <p className="text-2xl font-bold">{shortUrl(join)}</p>
                {!connected && <ConnectionBadge connected={false} />}
              </div>
            </div>
          )}
        </section>
      )}
      <section className="flex min-w-0 flex-col gap-4">
        <h2 className="text-3xl font-bold">
          {ranked ? 'Ranking' : `Gracze (${players.length})`}
        </h2>
        <PlayerList players={players} answering={state?.answering} ranked={ranked} large />
      </section>
    </main>
  )
}

const shortUrl = (join: JoinInfo) => join.url.replace('http://', '')

function describe({ phase, running }: TvState) {
  if (phase === 'ready') return 'Zaraz zaczynamy'
  if (phase === 'paused') return 'Pauza'
  if (phase === 'answering') return 'Stop!'
  return running ? 'Muzyka gra' : 'Wczytywanie…'
}

function RevealedSong({ answer }: { answer: Answer }) {
  return (
    <div className="flex flex-col gap-5">
      <img
        src={answer.cover}
        alt=""
        className="aspect-video w-full max-w-lg rounded-lg object-cover"
      />
      <div>
        <p className="text-5xl font-bold break-words">{answer.title}</p>
        <p className="mt-2 text-3xl break-words text-slate-300">{answer.artist}</p>
      </div>
      <p className="text-4xl font-bold break-words text-emerald-400">
        {answer.winner ? `${answer.winner}: +${answer.points} punktów` : 'Nikt nie zgadł'}
      </p>
    </div>
  )
}

/**
 * Rozmyta atrapa. Zawsze taka sama, a prawdziwych danych piosenki w ogóle tu nie ma,
 * więc nie da się ich odczytać nawet w narzędziach przeglądarki.
 */
function HiddenSong() {
  return (
    <div className="flex items-center gap-6" aria-label="Ukryta piosenka">
      <div className="size-40 shrink-0 overflow-hidden rounded-lg">
        <div className="size-full scale-125 bg-[conic-gradient(#f59e0b,#db2777,#6366f1,#10b981,#f59e0b)] blur-xl" />
      </div>
      <div className="blur-md select-none" aria-hidden>
        <p className="text-5xl font-bold">Tajny tytuł</p>
        <p className="mt-3 text-3xl">Wykonawca</p>
      </div>
    </div>
  )
}
