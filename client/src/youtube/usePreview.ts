import { useEffect, useRef, useState } from 'react'
import { describeError, loadYouTubeApi, PlayerState, type YouTubePlayer } from './api.ts'

type Song = { videoId: string; startAt?: number }
export type Preview = ReturnType<typeof usePreview>

/**
 * Osobny odtwarzacz do odsłuchu z biblioteki. Działa tylko w tej przeglądarce: niczego nie
 * wysyła do serwera, więc nie zmienia gry.
 */
export function usePreview() {
  const container = useRef<HTMLDivElement>(null)
  const player = useRef<YouTubePlayer | null>(null)
  /** Piosenka kliknięta, zanim odtwarzacz był gotowy. */
  const waiting = useRef<Song | null>(null)
  /** Czy film już ruszył. Wcześniej YouTube nie zna jeszcze aktualnej sekundy. */
  const [started, setStarted] = useState(false)
  const [error, setError] = useState('')

  // Odtwarzacz powstaje od razu, a nie po kliknięciu. Safari pozwala włączyć dźwięk tylko
  // w chwili kliknięcia, więc wtedy musi już być gotowy.
  useEffect(() => {
    let cancelled = false
    const element = container.current!
    const place = document.createElement('div')
    element.append(place)
    loadYouTubeApi().then(
      (api) => {
        if (cancelled) return
        const created = new api.Player(place, {
          width: '100%',
          height: '100%',
          playerVars: { origin: window.location.origin, playsinline: 1, rel: 0, fs: 0 },
          events: {
            onReady: () => {
              if (cancelled) return
              player.current = created
              if (waiting.current) load(waiting.current)
            },
            onStateChange: ({ data }) => {
              if (data !== PlayerState.Playing) return
              setStarted(true)
              setError('')
            },
            onError: ({ data }) => setError(describeError(data)),
            onAutoplayBlocked: () => setError('Przeglądarka zablokowała dźwięk. Kliknij odtwarzanie w odtwarzaczu.'),
          },
        })
      },
      (reason: Error) => !cancelled && setError(reason.message),
    )
    return () => {
      cancelled = true
      player.current?.destroy()
      player.current = null
      element.replaceChildren()
    }
  }, [])

  function load({ videoId, startAt = 0 }: Song) {
    waiting.current = null
    player.current!.loadVideoById({ videoId, startSeconds: startAt })
  }

  return {
    container,
    started,
    error,
    play(song: Song) {
      setStarted(false)
      setError('')
      if (player.current) load(song)
      else waiting.current = song
    },
    stop() {
      waiting.current = null
      player.current?.stopVideo()
      setStarted(false)
    },
    seekBy(seconds: number) {
      if (!player.current) return
      const duration = player.current.getDuration()
      const end = duration > 0 ? duration - 1 : Infinity
      player.current.seekTo(Math.min(Math.max(0, player.current.getCurrentTime() + seconds), end), true)
    },
    /** Pełna sekunda, na której jest film. */
    second: () => Math.floor(player.current?.getCurrentTime() ?? 0),
  }
}
