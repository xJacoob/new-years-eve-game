import { useEffect, useState } from 'react'
import type { Socket } from 'socket.io-client'
import type { HostEvents, HostRequests, LibrarySong } from '../../shared/types.ts'
import { SmallButton } from './Button.tsx'
import { minutes } from './minutes.ts'
import type { Preview } from './youtube/usePreview.ts'

/** Odsłuch piosenki z biblioteki. Bez piosenki jest ukryty, ale odtwarzacz czeka gotowy. */
export function SongPreview(props: {
  socket: Socket<HostEvents, HostRequests>
  preview: Preview
  song: LibrarySong | null
  disabled: boolean
  onClose: () => void
}) {
  const { socket, preview, song, disabled, onClose } = props
  const [message, setMessage] = useState('')
  useEffect(() => setMessage(''), [song?.videoId])

  async function startHere() {
    const second = preview.second()
    try {
      const result = await socket.timeout(5000).emitWithAck('setStartAt', song!.videoId, second)
      setMessage(result.ok ? `Zapisane. Piosenka zacznie się od ${minutes(second)}.` : result.error)
    } catch {
      setMessage('Serwer nie odpowiada. Spróbuj jeszcze raz.')
    }
  }

  return (
    <div hidden={!song} className="rounded border border-line p-3">
      <p className="mb-2 break-words">
        Odsłuch: <b>{song?.title}</b> <span className="text-soft">{song?.artist}</span>
        {!!song?.startAt && <span className="text-soft"> (start od {minutes(song.startAt)})</span>}
      </p>
      {/* Na odtwarzaczu nic nie może leżeć. Tego wymaga YouTube. */}
      <div ref={preview.container} className="aspect-video min-h-[270px] w-full bg-black" />
      {preview.error && (
        <p role="alert" className="mt-2 text-bulb">
          {preview.error}
        </p>
      )}
      <div className="mt-2 flex flex-wrap gap-2">
        {[-10, 10].map((seconds) => (
          <SmallButton
            key={seconds}
            disabled={!preview.started}
            aria-label={`Odsłuch: ${seconds > 0 ? '+' : '−'}10 s`}
            onClick={() => preview.seekBy(seconds)}
          >
            {seconds > 0 ? '+' : '−'}10 s
          </SmallButton>
        ))}
        <SmallButton disabled={disabled || !preview.started} onClick={startHere}>
          Zacznij od tego miejsca
        </SmallButton>
        <SmallButton onClick={onClose}>Zamknij odsłuch</SmallButton>
      </div>
      <p role="status" className="mt-1 text-soft">
        {message}
      </p>
    </div>
  )
}
