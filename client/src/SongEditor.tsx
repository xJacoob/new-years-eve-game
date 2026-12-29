import { useState, type FormEvent } from 'react'
import type { SaveResult, Song } from '../../shared/types.ts'
import { SmallButton } from './Button.tsx'

/** Formularz piosenki: link, tytuł, wykonawca i miejsce startu. */
export function SongEditor(props: {
  song: Song
  disabled: boolean
  onSave: (song: Song) => Promise<SaveResult>
  onClose: () => void
}) {
  const { song, disabled, onSave, onClose } = props
  const [url, setUrl] = useState(song.url)
  const [title, setTitle] = useState(song.title)
  const [artist, setArtist] = useState(song.artist)
  const [startAt, setStartAt] = useState(song.startAt ? String(song.startAt) : '')
  const [error, setError] = useState('')

  async function submit(event: FormEvent) {
    event.preventDefault()
    const seconds = startAt.trim().replace(',', '.')
    if (seconds && !/^\d+(\.\d+)?$/.test(seconds)) {
      return setError('Start musi być liczbą sekund, np. 45.')
    }
    try {
      const result = await onSave({ url, title, artist, ...(seconds && { startAt: Number(seconds) }) })
      if (result.ok) onClose()
      else setError(result.error)
    } catch {
      setError('Serwer nie odpowiada. Spróbuj jeszcze raz.')
    }
  }

  return (
    <form onSubmit={submit} className="flex w-full flex-col gap-2 rounded bg-night/50 p-3 text-base">
      <Field label="Link" value={url} onChange={setUrl} />
      <Field label="Tytuł" value={title} onChange={setTitle} />
      <Field label="Wykonawca" value={artist} onChange={setArtist} />
      <Field label="Start (sekunda)" value={startAt} onChange={setStartAt} placeholder="od początku" />
      {error && (
        <p role="alert" className="text-bulb">
          {error}
        </p>
      )}
      <span className="flex gap-2">
        <SmallButton type="submit" disabled={disabled || !url.trim() || !title.trim() || !artist.trim()}>
          Zapisz
        </SmallButton>
        <SmallButton onClick={onClose}>Anuluj</SmallButton>
      </span>
    </form>
  )
}

function Field(props: { label: string; value: string; onChange: (value: string) => void; placeholder?: string }) {
  return (
    <label className="flex items-center gap-2">
      <span className="w-28 shrink-0">{props.label}</span>
      <input
        value={props.value}
        placeholder={props.placeholder}
        onChange={(event) => props.onChange(event.target.value)}
        className="min-w-0 flex-1 rounded border border-line bg-night px-2 py-1"
      />
    </label>
  )
}
