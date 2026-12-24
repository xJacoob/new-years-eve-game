import { useEffect, useState, type FormEvent } from 'react'
import type { PhoneEvents, PhoneRequests, PhoneState } from '../../../shared/types.ts'
import { ConnectionBadge } from '../ConnectionBadge.tsx'
import { useSocket } from '../useSocket.ts'

// Pamięć przeglądarki. Zostaje po odświeżeniu i zamknięciu karty.
const TOKEN = 'gra-klucz'
const NAME = 'gra-imie'

export function Phone() {
  const { socket, connected } = useSocket<PhoneEvents, PhoneRequests>('/', () => ({
    token: localStorage.getItem(TOKEN),
  }))
  // undefined: jeszcze nie wiemy. null: serwer nas nie zna, trzeba podać imię.
  const [state, setState] = useState<PhoneState | null | undefined>(undefined)

  useEffect(() => {
    socket.on('state', setState)
    return () => void socket.off('state', setState)
  }, [socket])

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 p-6 text-center">
      {state === undefined && <h1 className="text-3xl font-bold">Jaka to piosenka?</h1>}
      {state === null && (
        <JoinForm
          disabled={!connected}
          onJoin={(name, onError) =>
            socket.timeout(5000).emit('join', name, (failed, result) => {
              if (failed) return onError('Serwer nie odpowiada. Spróbuj jeszcze raz.')
              if (!result.ok) return onError(result.error)
              localStorage.setItem(TOKEN, result.token)
              localStorage.setItem(NAME, name)
            })
          }
        />
      )}
      {state && (
        <>
          <header>
            <h1 className="text-3xl font-bold break-words">{state.name}</h1>
            <p className="text-xl text-slate-300 tabular-nums">
              {state.score} pkt · miejsce {state.place}
            </p>
          </header>
          <BuzzButton
            state={state}
            connected={connected}
            onBuzz={() => socket.emit('buzz', state.songNumber)}
          />
        </>
      )}
      <ConnectionBadge connected={connected} />
    </main>
  )
}

function BuzzButton(props: { state: PhoneState; connected: boolean; onBuzz: () => void }) {
  const { state, connected } = props
  const canBuzz = connected && state.status === 'buzz'
  const { title, note, color } = connected
    ? describe(state)
    : { title: 'Brak połączenia', note: 'Zaraz spróbuję ponownie', color: 'bg-slate-800' }

  return (
    <button
      type="button"
      disabled={!canBuzz}
      // Reagujemy na dotknięcie, a nie na puszczenie palca. Liczy się każda chwila.
      onPointerDown={canBuzz ? props.onBuzz : undefined}
      // Zapas dla klawiatury i czytników ekranu. Drugie zgłoszenie serwer pominie.
      onClick={canBuzz ? props.onBuzz : undefined}
      className={`flex aspect-square w-full touch-manipulation flex-col items-center justify-center gap-3 rounded-3xl p-6 select-none active:brightness-125 ${color}`}
    >
      <span className="text-4xl font-bold break-words" aria-live="assertive">
        {title}
      </span>
      {note && <span className="text-xl">{note}</span>}
    </button>
  )
}

function describe({ status, points, answering, place, score }: PhoneState) {
  switch (status) {
    case 'buzz':
      return { title: 'Zgłoś się', note: '', color: 'bg-emerald-600' }
    case 'answering':
      return {
        title: 'Odpowiadasz!',
        note: `Powiedz tytuł i wykonawcę. Grasz o ${points} pkt`,
        color: 'bg-amber-700',
      }
    case 'other':
      return { title: 'Czekaj', note: `Odpowiada ${answering}`, color: 'bg-slate-800' }
    case 'locked':
      return { title: 'Zablokowany', note: 'Wracasz w następnej piosence', color: 'bg-red-900' }
    case 'won':
      return { title: 'Brawo!', note: `+${points} pkt`, color: 'bg-emerald-800' }
    case 'revealed':
      return { title: 'Koniec piosenki', note: 'Odpowiedź jest na telewizorze', color: 'bg-slate-800' }
    case 'podium':
      return { title: `${place}. miejsce`, note: `Koniec gry. Masz ${score} pkt`, color: 'bg-indigo-800' }
    case 'wait':
      return { title: 'Czekaj', note: 'Zgłosisz się, gdy zagra muzyka', color: 'bg-slate-800' }
  }
}

function JoinForm(props: {
  disabled: boolean
  onJoin: (name: string, onError: (message: string) => void) => void
}) {
  const [name, setName] = useState(() => localStorage.getItem(NAME) ?? '')
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)

  function submit(event: FormEvent) {
    event.preventDefault()
    setError('')
    setSending(true)
    props.onJoin(name, (message) => {
      setSending(false)
      setError(message)
    })
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <h1 className="text-3xl font-bold">Jaka to piosenka?</h1>
      <label className="flex flex-col gap-2 text-left text-lg">
        Twoje imię
        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={20}
          autoComplete="off"
          enterKeyHint="go"
          className="rounded-xl border border-slate-500 bg-slate-800 p-4 text-2xl"
        />
      </label>
      {error && (
        <p role="alert" className="text-left text-lg text-amber-400">
          {error}
        </p>
      )}
      <button
        disabled={props.disabled || sending || !name.trim()}
        className="rounded-xl bg-emerald-600 p-4 text-2xl font-bold disabled:opacity-40"
      >
        {sending ? 'Dołączanie…' : 'Dołącz'}
      </button>
    </form>
  )
}
