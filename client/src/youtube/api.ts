// Ładowanie oficjalnej biblioteki YouTube IFrame API i jej typy (tylko to, czego używamy).

export const PlayerState = {
  Unstarted: -1,
  Ended: 0,
  Playing: 1,
  Paused: 2,
  Buffering: 3,
  Cued: 5,
} as const

export type YouTubePlayer = {
  cueVideoById(options: { videoId: string; startSeconds: number }): void
  loadVideoById(options: { videoId: string; startSeconds: number }): void
  playVideo(): void
  stopVideo(): void
  mute(): void
  pauseVideo(): void
  seekTo(seconds: number, allowSeekAhead: boolean): void
  getPlayerState(): number
  getCurrentTime(): number
  getDuration(): number
  destroy(): void
}

type PlayerOptions = {
  width: string
  height: string
  playerVars: Record<string, string | number>
  events: {
    onReady: () => void
    onStateChange: (event: { data: number }) => void
    onError: (event: { data: number }) => void
    onAutoplayBlocked: () => void
  }
}

type YouTubeApi = { Player: new (element: HTMLElement, options: PlayerOptions) => YouTubePlayer }

declare global {
  interface Window {
    YT?: YouTubeApi
    onYouTubeIframeAPIReady?: () => void
  }
}

let loading: Promise<YouTubeApi> | null = null

export function loadYouTubeApi(): Promise<YouTubeApi> {
  loading ??= new Promise<YouTubeApi>((resolve, reject) => {
    // YouTube sam wywołuje tę funkcję, gdy skończy się ładować.
    window.onYouTubeIframeAPIReady = () => resolve(window.YT!)
    const script = document.createElement('script')
    script.src = 'https://www.youtube.com/iframe_api'
    script.onerror = () => {
      loading = null // pozwala spróbować ponownie
      script.remove()
      reject(new Error('Nie udało się wczytać YouTube. Sprawdź internet i odśwież panel.'))
    }
    document.head.append(script)
  })
  return loading
}

export function describeError(code: number): string {
  switch (code) {
    case 2:
      return 'Link do piosenki jest nieprawidłowy.'
    case 100:
      return 'Film został usunięty albo jest prywatny.'
    case 101:
    case 150:
      // YouTube podaje ten sam kod także dla filmów, które nie istnieją.
      return 'YouTube nie odtworzy tego filmu w grze: jest zablokowany albo już nie istnieje. Znajdź inny link.'
    case 153:
      return 'YouTube nie rozpoznał strony. Otwórz panel przez http://localhost.'
    default:
      return `Odtwarzacz zgłosił błąd (kod ${code}).`
  }
}
