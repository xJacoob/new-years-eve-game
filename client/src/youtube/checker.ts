import type { SongToCheck } from '../../../shared/types.ts'
import { describeError, loadYouTubeApi, PlayerState } from './api.ts'

/** Tyle czekamy, aż piosenka ruszy. */
const TIMEOUT_MS = 12_000
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

export type Checker = {
  /** Zwraca opis problemu albo null, gdy piosenka działa. */
  check: (song: SongToCheck) => Promise<string | null>
  destroy: () => void
}

/**
 * Sprawdza piosenki, naprawdę je odtwarzając, tylko bez dźwięku. Samo zapytanie, czy film
 * istnieje, nie wystarcza: film może być dostępny na YouTube, a zablokowany w innych stronach.
 */
export async function createChecker(container: HTMLElement): Promise<Checker> {
  const api = await loadYouTubeApi()
  const place = document.createElement('div')
  container.replaceChildren(place)

  /** Kod ostatniego błędu dla sprawdzanej właśnie piosenki. */
  let errorCode: number | null = null
  let destroyed = false

  const player = await new Promise<InstanceType<typeof api.Player>>((resolve) => {
    const created = new api.Player(place, {
      width: '100%',
      height: '100%',
      playerVars: { origin: window.location.origin, playsinline: 1, rel: 0, fs: 0, mute: 1 },
      events: {
        onReady: () => resolve(created),
        onStateChange: () => {},
        onError: ({ data }) => (errorCode = data),
        onAutoplayBlocked: () => {},
      },
    })
  })
  player.mute()

  async function attempt({ videoId, startAt = 0 }: SongToCheck): Promise<string | null> {
    player.stopVideo()
    await wait(300) // spóźnione wiadomości o poprzedniej piosence zdążą przyjść i przepaść
    if (destroyed) return null
    errorCode = null
    player.loadVideoById({ videoId, startSeconds: startAt })

    const deadline = performance.now() + TIMEOUT_MS
    let lastTime: number | null = null
    let moves = 0
    while (performance.now() < deadline && !destroyed) {
      await wait(200)
      if (errorCode !== null) return describeError(errorCode)

      const duration = player.getDuration()
      if (player.getPlayerState() !== PlayerState.Playing || duration <= 0) continue
      if (startAt >= duration) {
        return `startAt (${startAt} s) jest za końcem filmu, który trwa ${Math.floor(duration)} s.`
      }
      // Jak w grze: liczy się dopiero to, że czas filmu naprawdę się posuwa.
      const time = player.getCurrentTime()
      if (lastTime !== null && time > lastTime) moves++
      lastTime = time
      if (moves >= 3) return null
    }
    return 'Film nie ruszył przez 12 sekund. Mogła to być reklama, więc sprawdź go ręcznie.'
  }

  return {
    async check(song) {
      // Druga próba odsiewa chwilowe kłopoty z siecią.
      return (await attempt(song)) && (await attempt(song))
    },
    destroy() {
      destroyed = true
      player.destroy()
      container.replaceChildren()
    },
  }
}
