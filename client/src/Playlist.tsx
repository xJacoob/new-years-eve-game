import { memo, useState, type FormEvent } from 'react'
import type { Socket } from 'socket.io-client'
import type { HostEvents, HostRequests, PlaylistSong, PlaylistView } from '../../shared/types.ts'
import { SmallButton } from './Button.tsx'
import { LongList } from './LongList.tsx'
import { SongEditor } from './SongEditor.tsx'

type HostSocket = Socket<HostEvents, HostRequests>

type Props = {
  socket: HostSocket
  playlist: PlaylistView
  /** Tylu piosenek z początku nie da się już ruszyć. */
  locked: number
  disabled: boolean
}

/** Playlista gry. `memo`, bo stan gry zmienia się co sekundę, a lista rzadko. */
export const Playlist = memo(function Playlist({ socket, playlist, locked, disabled }: Props) {
  const played = playlist.songs.slice(0, locked)
  const waiting = playlist.songs.slice(locked)

  return (
    <section className="flex min-w-0 flex-col gap-3 rounded-lg bg-panel p-4">
      <h2 className="text-2xl font-bold">Playlista gry ({playlist.songs.length})</h2>
      <div className="flex flex-wrap gap-2">
        <SmallButton disabled={disabled || waiting.length < 2} onClick={() => socket.emit('shuffleSongs')}>
          Wymieszaj pozostałe
        </SmallButton>
        <SmallButton disabled={disabled || waiting.length === 0} onClick={() => socket.emit('clearPlaylist')}>
          Wyczyść playlistę
        </SmallButton>
        <SmallButton disabled={disabled || !playlist.undo} onClick={() => socket.emit('undoPlaylist')}>
          Cofnij{playlist.undo && ` (${playlist.undo})`}
        </SmallButton>
      </div>

      <SavedPlaylists socket={socket} playlist={playlist} disabled={disabled} />

      {played.length > 0 && (
        <details className="border-t border-line pt-2">
          <summary className="cursor-pointer font-bold">Zagrane i bieżąca ({played.length})</summary>
          <LongList items={played}>
            {(song, index) => (
              <li key={song.videoId} className="py-1 text-soft">
                <Name song={song} number={index + 1} />
              </li>
            )}
          </LongList>
        </details>
      )}

      {waiting.length > 0 ? (
        <div className="max-h-[70vh] overflow-y-auto border-t border-line">
          <LongList items={waiting}>
            {(song, index) => (
              <Row
                key={song.videoId}
                socket={socket}
                song={song}
                place={locked + index}
                first={index === 0}
                last={index === waiting.length - 1}
                disabled={disabled}
              />
            )}
          </LongList>
        </div>
      ) : (
        <p className="border-t border-line pt-2 text-soft">Nie ma piosenek, które czekają na granie.</p>
      )}
    </section>
  )
})

type RowProps = {
  socket: HostSocket
  song: PlaylistSong
  place: number
  first: boolean
  last: boolean
  disabled: boolean
}

function Row({ socket, song, place, first, last, disabled }: RowProps) {
  const [editing, setEditing] = useState(false)
  const move = (to: number) => socket.emit('moveSong', song.videoId, to)
  return (
    <li className="flex flex-wrap items-center gap-2 border-b border-line/50 py-2">
      <span className="min-w-40 flex-1">
        <Name song={song} number={place + 1} />
      </span>
      <span className="flex flex-wrap gap-1">
        <SmallButton disabled={disabled || first} aria-label={`Wyżej: ${song.title}`} onClick={() => move(place - 1)}>
          ↑
        </SmallButton>
        <SmallButton disabled={disabled || last} aria-label={`Niżej: ${song.title}`} onClick={() => move(place + 1)}>
          ↓
        </SmallButton>
        <SmallButton
          disabled={disabled || first}
          aria-label={`Na początek: ${song.title}`}
          // Serwer sam nie wpuści piosenki przed zagrane.
          onClick={() => move(0)}
        >
          Na początek
        </SmallButton>
        <SmallButton
          aria-label={`Popraw na playliście: ${song.title}`}
          aria-expanded={editing}
          onClick={() => setEditing(!editing)}
        >
          Popraw
        </SmallButton>
        <SmallButton
          disabled={disabled}
          aria-label={`Usuń z playlisty: ${song.title}`}
          onClick={() => socket.emit('removeSong', song.videoId)}
        >
          Usuń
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
}

const Name = ({ song, number }: { song: PlaylistSong; number: number }) => (
  <span className="break-words">
    <span className="tabular-nums">{number}.</span> <b>{song.title}</b>{' '}
    <span className="text-soft">{song.artist}</span>
  </span>
)

/** Zapisywanie playlisty pod nazwą i wczytywanie innej. */
function SavedPlaylists({ socket, playlist, disabled }: Omit<Props, 'locked'>) {
  const [name, setName] = useState('')
  const [removing, setRemoving] = useState<string | null>(null)
  const typed = name.replace(/\s+/g, ' ').trim()
  const exists = playlist.saved.some(
    (saved) => saved.name.toLocaleLowerCase('pl') === typed.toLocaleLowerCase('pl'),
  )

  function submit(event: FormEvent) {
    event.preventDefault()
    socket.emit('savePlaylist', typed)
    setName('')
  }

  return (
    <div className="flex flex-col gap-2 border-t border-line pt-2">
      <h3 className="text-lg font-bold">Zapisane playlisty</h3>
      <ul className="flex flex-col gap-1">
        {playlist.saved.map((saved) => (
          <li key={saved.name} className="flex flex-wrap items-center gap-2">
            <span className="min-w-32 flex-1 break-words">
              {removing === saved.name ? `Usunąć zapis „${saved.name}”?` : `${saved.name} (${saved.count})`}
            </span>
            {removing === saved.name ? (
              <>
                <SmallButton
                  disabled={disabled}
                  onClick={() => {
                    socket.emit('forgetPlaylist', saved.name)
                    setRemoving(null)
                  }}
                >
                  Tak, usuń
                </SmallButton>
                <SmallButton onClick={() => setRemoving(null)}>Anuluj</SmallButton>
              </>
            ) : (
              <>
                <SmallButton
                  disabled={disabled}
                  aria-label={`Wczytaj playlistę: ${saved.name}`}
                  onClick={() => socket.emit('loadPlaylist', saved.name)}
                >
                  Wczytaj
                </SmallButton>
                <SmallButton
                  disabled={disabled}
                  aria-label={`Usuń zapisaną playlistę: ${saved.name}`}
                  onClick={() => setRemoving(saved.name)}
                >
                  Usuń
                </SmallButton>
              </>
            )}
          </li>
        ))}
      </ul>
      <form onSubmit={submit} className="flex flex-wrap gap-2">
        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={40}
          placeholder="Nazwa playlisty"
          aria-label="Nazwa playlisty"
          className="min-w-32 flex-1 rounded border border-line bg-night px-2 py-1"
        />
        <SmallButton type="submit" disabled={disabled || !typed || playlist.songs.length === 0}>
          {exists ? 'Nadpisz' : 'Zapisz obecną'}
        </SmallButton>
      </form>
    </div>
  )
}
