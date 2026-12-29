import { memo, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { flushSync } from 'react-dom'
import type { Socket } from 'socket.io-client'
import type {
  HostEvents,
  HostRequests,
  ImportReport,
  LibraryCategory,
  LibrarySong,
  PlaylistSong,
} from '../../shared/types.ts'
import { SmallButton } from './Button.tsx'
import { LongList } from './LongList.tsx'
import { minutes } from './minutes.ts'
import { NewSong } from './NewSong.tsx'
import { SongEditor } from './SongEditor.tsx'
import { SongPreview } from './SongPreview.tsx'
import { usePreview } from './youtube/usePreview.ts'

type HostSocket = Socket<HostEvents, HostRequests>

/** Serwer przyjmuje wiadomości do 5 MB. Większy plik zerwałby połączenie. */
const MAX_FILE_BYTES = 4_500_000

/** Do szukania: małe litery, bez ogonków. "Zolc" znajdzie "Żółć". */
const fold = (text: string) =>
  text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/ł/g, 'l')

/** Wszystkie piosenki. `memo`, bo stan gry zmienia się co sekundę, a biblioteka rzadko. */
export const Library = memo(function Library(props: {
  socket: HostSocket
  categories: LibraryCategory[]
  playlist: PlaylistSong[]
  /** Odsłuch tylko wtedy, gdy nie trwa runda i muzyka z gry stoi. Dwa odtwarzacze nie mogą grać naraz. */
  mayListen: boolean
  disabled: boolean
}) {
  const { socket, categories, playlist, mayListen, disabled } = props
  const preview = usePreview()
  const [listeningId, setListeningId] = useState<string | null>(null)
  const [open, setOpen] = useState<string[]>([])
  const [typed, setTyped] = useState('')
  // Pisanie ma pierwszeństwo przed rysowaniem wyników.
  const query = useDeferredValue(typed)

  const added = useMemo(() => new Set(playlist.map((song) => song.videoId)), [playlist])
  const all = useMemo(
    () => categories.flatMap(({ songs }) => songs.map((song) => ({ song, text: fold(`${song.title} ${song.artist}`) }))),
    [categories],
  )
  const words = useMemo(() => fold(query).split(/\s+/).filter(Boolean), [query])
  const found = useMemo(
    () => all.filter(({ text }) => words.every((word) => text.includes(word))).map(({ song }) => song),
    [all, words],
  )

  const listening = all.find(({ song }) => song.videoId === listeningId)?.song ?? null

  const listen = useCallback((song: LibrarySong) => {
    // Odtwarzacz musi być widoczny, zanim ruszy, a ruszyć musi jeszcze w trakcie kliknięcia (Safari).
    flushSync(() => setListeningId(song.videoId))
    preview.play(song)
  }, [])

  // Start rundy, zmiana linku albo nowa biblioteka zamyka odsłuch.
  const mustClose = !!listeningId && (!mayListen || !listening)
  useEffect(() => {
    if (!mustClose) return
    preview.stop()
    setListeningId(null)
  }, [mustClose])

  const row = (song: LibrarySong) => (
    <Row
      key={song.videoId}
      socket={socket}
      song={song}
      added={added.has(song.videoId)}
      mayListen={mayListen}
      onListen={listen}
      disabled={disabled}
    />
  )

  return (
    <section className="flex min-w-0 flex-col gap-3 rounded-lg bg-panel p-4">
      <h2 className="text-2xl font-bold">Biblioteka ({all.length})</h2>
      <ImportFile socket={socket} disabled={disabled} />
      {/* Po dodaniu szukamy nowej piosenki, żeby od razu było widać jej przyciski. */}
      <NewSong socket={socket} disabled={disabled} onAdded={(song) => setTyped(song.title)} />
      <SongPreview
        socket={socket}
        preview={preview}
        song={mustClose ? null : listening}
        disabled={disabled}
        onClose={() => {
          preview.stop()
          setListeningId(null)
        }}
      />
      {!mayListen && (
        <p className="text-soft">Odsłuch działa między rundami, gdy muzyka z gry jest zatrzymana.</p>
      )}
      <input
        type="search"
        value={typed}
        onChange={(event) => setTyped(event.target.value)}
        placeholder="Szukaj tytułu lub wykonawcy"
        aria-label="Szukaj w bibliotece"
        className="rounded border border-line bg-night px-3 py-2"
      />
      <div className="max-h-[80vh] overflow-y-auto border-t border-line">
        {words.length > 0 ? (
          <>
            <p role="status" className="py-2 text-soft">
              Znalezione: {found.length}
            </p>
            {/* Nowe zapytanie zaczyna listę od góry. */}
            <LongList key={query} items={found}>
              {row}
            </LongList>
          </>
        ) : (
          categories.map(({ name, songs }) => {
            const expanded = open.includes(name)
            return (
              <div key={name} className="border-b border-line">
                <button
                  type="button"
                  aria-expanded={expanded}
                  onClick={() => setOpen(expanded ? open.filter((other) => other !== name) : [...open, name])}
                  className="flex w-full gap-2 py-2 text-left text-lg font-bold hover:text-bulb"
                >
                  <span aria-hidden>{expanded ? '▾' : '▸'}</span>
                  {name} ({songs.length})
                </button>
                {expanded && (
                  <>
                    <AddRandom socket={socket} category={name} disabled={disabled} />
                    <LongList items={songs}>{row}</LongList>
                  </>
                )}
              </div>
            )
          })
        )}
      </div>
    </section>
  )
})

const Row = memo(function Row(props: {
  socket: HostSocket
  song: LibrarySong
  added: boolean
  mayListen: boolean
  onListen: (song: LibrarySong) => void
  disabled: boolean
}) {
  const { socket, song, added, mayListen, onListen, disabled } = props
  const [editing, setEditing] = useState(false)
  return (
    <li className="flex flex-wrap items-center gap-2 border-t border-line/50 py-2">
      <span className="min-w-40 flex-1 break-words">
        <b>{song.title}</b> <span className="text-soft">{song.artist}</span>{' '}
        <span className="text-soft tabular-nums">
          {song.durationSec && minutes(song.durationSec)}
          {!!song.startAt && ` od ${minutes(song.startAt)}`}
        </span>
        {song.uncertain && (
          <span className="ml-1 rounded border border-gold px-1 text-bulb" title="Sprawdź link, tytuł i wykonawcę">
            niepewna
          </span>
        )}
      </span>
      <span className="flex gap-1">
        <SmallButton disabled={!mayListen} aria-label={`Odsłuchaj: ${song.title}`} onClick={() => onListen(song)}>
          Odsłuchaj
        </SmallButton>
        <SmallButton
          disabled={disabled || added}
          aria-label={added ? `Już na playliście: ${song.title}` : `Dodaj do playlisty: ${song.title}`}
          onClick={() => socket.emit('addSong', song.videoId)}
        >
          {added ? '✓ Na playliście' : 'Dodaj'}
        </SmallButton>
        <SmallButton
          aria-label={`Popraw w bibliotece: ${song.title}`}
          aria-expanded={editing}
          onClick={() => setEditing(!editing)}
        >
          Popraw
        </SmallButton>
      </span>
      {editing && (
        <SongEditor
          song={song}
          disabled={disabled}
          onSave={(data) => socket.timeout(5000).emitWithAck('editSong', song.videoId, data)}
          onClose={() => setEditing(false)}
        />
      )}
    </li>
  )
})

function AddRandom({ socket, category, disabled }: { socket: HostSocket; category: string; disabled: boolean }) {
  const [count, setCount] = useState('10')
  const [message, setMessage] = useState('')
  const wanted = /^\d{1,4}$/.test(count.trim()) ? Number(count) : 0

  async function submit(event: FormEvent) {
    event.preventDefault()
    try {
      const added = await socket.timeout(5000).emitWithAck('addRandom', category, wanted)
      setMessage(
        added === wanted
          ? `Dodane: ${added}.`
          : added > 0
            ? `Dodane: ${added}. Więcej nowych tu nie ma.`
            : 'Wszystkie z tej kategorii są już na playliście.',
      )
    } catch {
      setMessage('Serwer nie odpowiada. Spróbuj jeszcze raz.')
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-wrap items-center gap-2 pb-2">
      <label className="flex items-center gap-2">
        Losowe
        <input
          value={count}
          onChange={(event) => setCount(event.target.value)}
          inputMode="numeric"
          aria-label={`Ile losowych z kategorii ${category}`}
          className="w-16 rounded border border-line bg-night px-2 py-1 tabular-nums"
        />
      </label>
      <SmallButton type="submit" disabled={disabled || wanted < 1}>
        Dodaj losowe
      </SmallButton>
      <span role="status" className="text-soft">
        {message}
      </span>
    </form>
  )
}

function ImportFile({ socket, disabled }: { socket: HostSocket; disabled: boolean }) {
  const input = useRef<HTMLInputElement>(null)
  const [loading, setLoading] = useState(false)
  const [report, setReport] = useState<ImportReport | null>(null)

  async function load(file: File) {
    const failed = (error: string) => setReport({ ok: false, error, skipped: [] })
    if (file.size > MAX_FILE_BYTES) return failed('Plik jest za duży. Limit to 4,5 MB.')
    setReport(null)
    setLoading(true)
    try {
      setReport(await socket.timeout(15_000).emitWithAck('importLibrary', await file.text()))
    } catch {
      failed('Nie udało się wczytać pliku. Spróbuj jeszcze raz.')
    }
    setLoading(false)
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <input
        ref={input}
        type="file"
        accept=".json,application/json"
        aria-label="Plik biblioteki"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = '' // ten sam plik można wybrać drugi raz
          if (file) void load(file)
        }}
      />
      <SmallButton disabled={disabled || loading} onClick={() => input.current!.click()}>
        {loading ? 'Wczytuję…' : 'Wczytaj bibliotekę'}
      </SmallButton>
      {report && (
        <div role="status" className="flex w-full flex-col items-start gap-2 rounded border border-gold p-3">
          <p className="font-bold text-bulb">
            {report.ok ? `Wczytane piosenki: ${report.count}. Pominięte: ${report.skipped.length}.` : report.error}
          </p>
          {report.skipped.length > 0 && (
            <details className="w-full">
              <summary className="cursor-pointer">Pokaż pominięte ({report.skipped.length})</summary>
              <div className="max-h-60 overflow-y-auto">
                <LongList items={report.skipped}>
                  {(problem, index) => (
                    <li key={index} className="break-words">
                      {problem}
                    </li>
                  )}
                </LongList>
              </div>
            </details>
          )}
          <SmallButton onClick={() => setReport(null)}>Zamknij</SmallButton>
        </div>
      )}
    </div>
  )
}
