import { useState, type FormEvent } from 'react'
import type { Socket } from 'socket.io-client'
import type { HostEvents, HostRequests, Song } from '../../shared/types.ts'
import { SmallButton } from './Button.tsx'
import { SongEditor } from './SongEditor.tsx'

/** Dodawanie piosenki z linku. Tytuł i wykonawcę podpowiada YouTube, a prowadzący je zatwierdza. */
export function NewSong(props: {
  socket: Socket<HostEvents, HostRequests>
  disabled: boolean
  onAdded: (song: Song) => void
}) {
  const { socket, disabled, onAdded } = props
  const [url, setUrl] = useState('')
  const [draft, setDraft] = useState<Song | null>(null)
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)

  async function lookUp(event: FormEvent) {
    event.preventDefault()
    setMessage('')
    setLoading(true)
    try {
      const result = await socket.timeout(8000).emitWithAck('lookUpSong', url)
      if (result.ok) setDraft(result)
      else {
        setMessage(result.error)
        if (result.manual) setDraft({ url, title: '', artist: '' })
      }
    } catch {
      setMessage('Serwer nie odpowiada. Spróbuj jeszcze raz.')
    }
    setLoading(false)
  }

  return (
    <div className="flex flex-col gap-2">
      {!draft && (
        <form onSubmit={lookUp} className="flex flex-wrap gap-2">
          <input
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            placeholder="Nowa piosenka: wklej link z YouTube"
            aria-label="Link do nowej piosenki"
            className="min-w-40 flex-1 rounded border border-line bg-night px-2 py-1"
          />
          <SmallButton type="submit" disabled={disabled || loading || !url.trim()}>
            {loading ? 'Sprawdzam…' : 'Dodaj z linku'}
          </SmallButton>
        </form>
      )}
      {message && (
        <p role="alert" className="text-bulb">
          {message}
        </p>
      )}
      {draft && (
        <SongEditor
          song={draft}
          disabled={disabled}
          onSave={async (song) => {
            const result = await socket.timeout(5000).emitWithAck('addToLibrary', song)
            if (result.ok) {
              setUrl('')
              onAdded(song)
            }
            return result
          }}
          onClose={() => {
            setDraft(null)
            setMessage('')
          }}
        />
      )}
    </div>
  )
}
