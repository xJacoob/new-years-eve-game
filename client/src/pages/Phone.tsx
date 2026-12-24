import { useEffect, useState, type FormEvent } from 'react'
import type { Me, PhoneEvents, PhoneRequests } from '../../../shared/types.ts'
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
  const [me, setMe] = useState<Me | null | undefined>(undefined)

  useEffect(() => {
    socket.on('me', setMe)
    return () => void socket.off('me', setMe)
  }, [socket])

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 p-6 text-center">
      {me === undefined && <h1 className="text-3xl font-bold">Jaka to piosenka?</h1>}
      {me === null && (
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
      {me && (
        <>
          <h1 className="text-4xl font-bold break-words">{me.name}</h1>
          <p className="text-2xl tabular-nums">{me.score} pkt</p>
          <p className="rounded-xl bg-slate-800 p-6 text-xl">Jesteś w grze. Czekaj na start.</p>
        </>
      )}
      <ConnectionBadge connected={connected} />
    </main>
  )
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
