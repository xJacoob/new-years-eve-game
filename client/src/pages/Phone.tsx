import { useEffect, useState, type FormEvent } from 'react'
import {
  MAX_THOUGHT_LENGTH,
  type PhoneEvents,
  type PhoneRequests,
  type PhoneState,
} from '../../../shared/types.ts'
import { ConnectionBadge } from '../ConnectionBadge.tsx'
import { lookOf } from '../stage/looks.ts'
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

  if (!state) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 p-6 text-center">
        <h1 className="text-6xl leading-none font-black">Jaka to piosenka?</h1>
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
        <ConnectionBadge connected={connected} />
      </main>
    )
  }

  return (
    // Dół ma stałą wysokość, więc duży przycisk nie ucieka spod palca.
    <main className="mx-auto grid min-h-dvh max-w-md grid-cols-[minmax(0,1fr)] grid-rows-[auto_1fr_minmax(7.5rem,auto)] gap-3 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] text-center">
      <Plate state={state} />
      <BuzzButton
        state={state}
        connected={connected}
        onBuzz={() => socket.emit('buzz', state.songNumber)}
      />
      <Thought
        text={state.thought}
        hidden={state.thoughtHidden}
        connected={connected}
        onSave={(text) => socket.emit('setThought', text)}
      />
    </main>
  )
}

/** Tablica jak na pulpicie w telewizorze: ten sam kolor, imię i punkty. */
function Plate({ state }: { state: PhoneState }) {
  const { color, ink } = lookOf(state.seat)
  return (
    <header
      className="overflow-hidden rounded-xl border-2 border-bulb"
      style={{ backgroundColor: color }}
    >
      <h1
        className={`px-3 pt-1 text-4xl leading-tight font-black break-words ${ink === 'dark' ? 'text-night' : 'text-cream'}`}
      >
        {state.name}
      </h1>
      <p className="bg-night/70 py-1 text-2xl leading-tight font-bold tabular-nums">
        {state.score} pkt, miejsce {state.place}
      </p>
    </header>
  )
}

function BuzzButton(props: { state: PhoneState; connected: boolean; onBuzz: () => void }) {
  const { state, connected } = props
  const canBuzz = connected && state.status === 'buzz'
  const { title, note, tone } = connected
    ? describe(state)
    : { title: 'Brak połączenia', note: 'Zaraz spróbuję ponownie', tone: 'off' as const }
  const look = lookOf(state.seat)

  return (
    <button
      type="button"
      disabled={!canBuzz}
      // Reagujemy na dotknięcie, a nie na puszczenie palca. Liczy się każda chwila.
      onPointerDown={canBuzz ? props.onBuzz : undefined}
      // Zapas dla klawiatury i czytników ekranu. Drugie zgłoszenie serwer pominie.
      onClick={canBuzz ? props.onBuzz : undefined}
      className={`relative m-auto flex aspect-square w-[min(100%,max(12rem,calc(100dvh-17rem)))] touch-manipulation flex-col items-center justify-center gap-1 rounded-full leading-none select-none [container-type:size] ${
        tone === 'live' ? 'active:scale-95 active:brightness-125' : ''
      }`}
      style={
        tone === 'live'
          ? { backgroundColor: look.color, color: look.ink === 'dark' ? '#070d2b' : '#fff8e7' }
          : TONES[tone]
      }
    >
      <Bulbs on={tone === 'live' || tone === 'gold'} />
      <span
        className="max-w-[80cqw] font-black"
        style={{ fontSize: `${titleSize(title)}cqw` }}
        aria-live="assertive"
      >
        {title}
      </span>
      {note && (
        <span className="max-w-[72cqw] text-[8.4cqw] leading-tight font-semibold break-words">{note}</span>
      )}
    </button>
  )
}

/** Wielkość napisu w procentach szerokości przycisku: im dłuższy, tym mniejszy. */
function titleSize(title: string) {
  const longest = Math.max(...title.split(' ').map((word) => word.length))
  return Math.min(22, 195 / (title.length <= 12 ? title.length : longest + 2))
}

const TONES = {
  off: { backgroundColor: '#101a55', color: '#fff8e7' },
  gold: { backgroundColor: '#e9a92f', color: '#070d2b' },
  burnt: { backgroundColor: '#41444f', color: '#fff8e7' },
}

const BULBS = 28

/** Obręcz z żarówkami, jak wokół zegara nad sceną. Świeci, gdy coś od gracza zależy. */
function Bulbs({ on }: { on: boolean }) {
  return (
    <svg viewBox="-100 -100 200 200" className="pointer-events-none absolute inset-0" aria-hidden>
      <circle r="95" fill="none" stroke={on ? '#8a5a16' : '#1c2870'} strokeWidth="10" />
      {Array.from({ length: BULBS }, (_, i) => {
        const angle = (i / BULBS) * Math.PI * 2
        return (
          <circle
            key={i}
            cx={Math.sin(angle) * 95}
            cy={Math.cos(angle) * 95}
            r="3"
            fill={on ? '#ffe3a3' : '#3d4da8'}
          />
        )
      })}
    </svg>
  )
}

/** Zdanie na transparent, który publiczność podnosi po każdej piosence. */
function Thought(props: {
  text: string
  hidden: boolean
  connected: boolean
  onSave: (text: string) => void
}) {
  const { text, hidden, connected } = props
  /** null: nie piszemy. */
  const [draft, setDraft] = useState<string | null>(null)

  function submit(event: FormEvent) {
    event.preventDefault()
    props.onSave(draft ?? '')
    setDraft(null)
  }

  if (draft !== null) {
    return (
      <form onSubmit={submit} className="flex flex-col gap-2 text-left">
        <label className="flex flex-col gap-1 text-xl font-semibold">
          Twoja myśl na transparencie
          <input
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            maxLength={MAX_THOUGHT_LENGTH}
            autoFocus
            autoComplete="off"
            enterKeyHint="done"
            className="rounded-lg border-2 border-line bg-panel px-3 py-2 text-2xl"
          />
        </label>
        <div className="flex items-center gap-2">
          <span className="flex-1 text-lg text-soft tabular-nums">
            {draft.length}/{MAX_THOUGHT_LENGTH}
          </span>
          <button
            type="button"
            onClick={() => setDraft(null)}
            className="rounded-lg bg-[#2b3c9e] px-4 py-2 text-xl font-extrabold"
          >
            Anuluj
          </button>
          <button
            disabled={!connected}
            className="rounded-lg bg-gold px-5 py-2 text-xl font-extrabold text-night disabled:opacity-40"
          >
            Zapisz
          </button>
        </div>
      </form>
    )
  }
  return (
    <section className="flex flex-col items-center justify-end gap-2">
      {text && (
        <p
          className={`line-clamp-2 w-full rounded border-2 px-3 py-1 text-xl leading-tight font-bold break-words ${
            hidden ? 'border-line text-soft line-through' : 'border-gold bg-cream text-night'
          }`}
        >
          {text}
        </p>
      )}
      {hidden && (
        <p className="text-lg leading-tight text-bulb">
          Prowadzący ukrył to zdanie. Możesz napisać inne.
        </p>
      )}
      <button
        type="button"
        onClick={() => setDraft(hidden ? '' : text)}
        className="rounded-lg bg-[#2b3c9e] px-5 py-2 text-xl font-extrabold"
      >
        {text ? 'Zmień myśl' : 'Napisz myśl na transparent'}
      </button>
      {!connected && <ConnectionBadge connected={false} />}
    </section>
  )
}

type Tone = 'live' | keyof typeof TONES

function describe(state: PhoneState): { title: string; note: string; tone: Tone } {
  const { status, points, answering, place, score } = state
  switch (status) {
    case 'buzz':
      return { title: 'Zgłoś się', note: '', tone: 'live' }
    case 'answering':
      return {
        title: 'Odpowiadasz!',
        note: `Powiedz tytuł i wykonawcę. Grasz o ${points} pkt`,
        tone: 'gold',
      }
    case 'other':
      return { title: 'Czekaj', note: `Odpowiada ${answering}`, tone: 'off' }
    case 'locked':
      return { title: 'Zablokowany', note: 'Wracasz w następnej piosence', tone: 'burnt' }
    case 'won':
      return { title: 'Brawo!', note: `+${points} pkt`, tone: 'gold' }
    case 'revealed':
      return { title: 'Koniec piosenki', note: 'Odpowiedź jest na telewizorze', tone: 'off' }
    case 'podium':
      return {
        title: `${place}. miejsce`,
        note: `Koniec gry. Masz ${score} pkt`,
        tone: place <= 3 ? 'gold' : 'off',
      }
    case 'wait':
      return { title: 'Czekaj', note: 'Zgłosisz się, gdy zagra muzyka', tone: 'off' }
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
      <label className="flex flex-col gap-2 text-left text-2xl font-semibold">
        Twoje imię
        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={20}
          autoComplete="off"
          enterKeyHint="go"
          className="rounded-xl border-2 border-line bg-panel p-3 text-3xl"
        />
      </label>
      {error && (
        <p role="alert" className="text-left text-xl text-bulb">
          {error}
        </p>
      )}
      <button
        disabled={props.disabled || sending || !name.trim()}
        className="rounded-xl bg-gold p-3 text-3xl font-black text-night disabled:opacity-40"
      >
        {sending ? 'Dołączanie…' : 'Dołącz'}
      </button>
    </form>
  )
}
