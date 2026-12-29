import { useEffect, useRef, useState } from 'react'
import type { PlayerReport } from '../../../shared/types.ts'
import { describeError, loadYouTubeApi, PlayerState, type YouTubePlayer } from './api.ts'

type Options = {
  song: { videoId: string; position: number; startAt: number } | null
  /** Piosenka czeka na pierwszy start. */
  waiting: boolean
  /** Czy muzyka ma teraz grać. Decyduje o tym serwer. */
  musicOn: boolean
  /** Czy wolno ją teraz puścić. Nie, gdy ktoś odpowiada. */
  mayPlay: boolean
  onPlay: () => void
  onPause: () => void
  onReport: (report: PlayerReport) => void
}

/** Jak często sprawdzamy odtwarzacz. */
const SAMPLE_MS = 100
/** Co najmniej tak często meldujemy serwerowi, że wszystko trwa. */
const REPORT_MS = 500
/** YouTube podaje czas filmu co ok. 0,25 s. Gdy stoi dłużej niż tyle, muzyki nie słychać. */
const STALL_MS = 800
/** Przez tyle po naszym poleceniu nie bierzemy zmian w odtwarzaczu za kliknięcie człowieka. */
const COMMAND_MS = 1000
/** Tyle czekamy na skutek polecenia "załaduj i graj", zanim spróbujemy zwykłego "graj". */
const LOAD_MS = 2000
/** Po tylu sekundach ciszy podpowiadamy, co może być nie tak. */
const STUCK_MS = 5000

/**
 * Spina odtwarzacz YouTube z grą.
 * - Serwer mówi, czy muzyka ma grać, a my puszczamy albo zatrzymujemy film.
 * - Kliknięcie w samym odtwarzaczu działa tak samo jak przyciski start i stop.
 * - Do serwera wracają meldunki, czy muzyka naprawdę gra.
 */
export function useMusic(options: Options) {
  const container = useRef<HTMLDivElement>(null)
  const player = useRef<YouTubePlayer | null>(null)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState('')
  const [hint, setHint] = useState<'blocked' | 'stuck' | null>(null)

  // Funkcje odtwarzacza powstają raz, a muszą widzieć zawsze najnowsze dane.
  const latest = useRef(options)
  latest.current = options
  /** Nasze ostatnie polecenie. Po nim poznajemy, co w odtwarzaczu kliknął człowiek. */
  const command = useRef({ at: 0, play: false })
  /** Pozycja, od której film ruszy. Obowiązuje, dopóki nie zaczął grać. */
  const cuedAt = useRef(0)
  /** Tuż po zmianie piosenki odtwarzacz podaje jeszcze stan i czas poprzedniej. */
  const switching = useRef(false)
  /** Kiedy wysłaliśmy polecenie "załaduj i graj" dla tej piosenki. */
  const loadSentAt = useRef(-Infinity)

  const videoId = options.song?.videoId ?? null
  const { musicOn } = options

  const noteCommand = (play: boolean) => {
    command.current = { at: performance.now(), play }
  }

  function cue(id: string, seconds: number) {
    cuedAt.current = seconds
    switching.current = true
    loadSentAt.current = -Infinity
    noteCommand(false)
    player.current?.cueVideoById({ videoId: id, startSeconds: seconds })
  }

  /**
   * Puszcza film. Tuż po zmianie piosenki YouTube nie zna jeszcze nowego filmu i na zwykłe
   * "graj" odpowiada błędem. Wtedy każemy mu załadować film i od razu grać. Robimy to
   * w chwili kliknięcia, bo tylko wtedy Safari pozwala włączyć dźwięk.
   */
  function startPlayer() {
    noteCommand(true)
    const now = performance.now()
    if (now - loadSentAt.current < LOAD_MS) return // polecenie jest już w drodze
    if (switching.current && latest.current.song) {
      loadSentAt.current = now
      player.current?.loadVideoById({
        videoId: latest.current.song.videoId,
        startSeconds: cuedAt.current,
      })
    } else {
      player.current?.playVideo()
    }
  }

  /** Film jest załadowany, ale jeszcze nie ruszył. */
  const notStarted = () => {
    if (switching.current) return true
    const state = player.current?.getPlayerState()
    return state === PlayerState.Cued || state === PlayerState.Unstarted
  }

  const position = () => (notStarted() ? cuedAt.current : (player.current?.getCurrentTime() ?? 0))

  // 1. Odtwarzacz powstaje raz, razem z panelem.
  useEffect(() => {
    let cancelled = false
    let pauseTimer: ReturnType<typeof setTimeout>
    const place = document.createElement('div') // YouTube zamieni ten element na swoje okno
    container.current!.append(place)

    const byHuman = () => performance.now() - command.current.at > COMMAND_MS

    function onStateChange(state: number) {
      clearTimeout(pauseTimer)
      const now = latest.current
      if (
        state === PlayerState.Unstarted ||
        state === PlayerState.Cued ||
        state === PlayerState.Playing
      ) {
        switching.current = false
      }
      if (state === PlayerState.Cued) {
        // YouTube potrafi zgłosić gotowość dopiero po poleceniu "graj" i je pominąć.
        loadSentAt.current = -Infinity
        if (now.musicOn || (command.current.play && !byHuman())) startPlayer()
      }
      if (state === PlayerState.Playing) {
        loadSentAt.current = -Infinity
        setHint(null)
        if (now.musicOn) return
        // Sami przed chwilą kazaliśmy grać i czekamy tylko, aż serwer to potwierdzi.
        if (!byHuman() && command.current.play) return
        if (byHuman() && now.mayPlay) now.onPlay()
        // Spóźniony start po kliknięciu stop albo próba puszczenia muzyki, gdy ktoś odpowiada.
        else player.current?.pauseVideo()
      } else if (state === PlayerState.Paused && now.musicOn && byHuman()) {
        // Przeciąganie paska też na chwilę zatrzymuje film, więc nie reagujemy od razu.
        pauseTimer = setTimeout(() => latest.current.onPause(), 400)
      } else if (state === PlayerState.Ended && now.musicOn) {
        now.onPause()
      }
    }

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
              setReady(true)
            },
            onStateChange: ({ data }) => onStateChange(data),
            onError: ({ data }) => {
              setError(describeError(data))
              latest.current.onPause()
            },
            onAutoplayBlocked: () => {
              setHint('blocked')
              latest.current.onPause()
            },
          },
        })
      },
      (reason: Error) => !cancelled && setError(reason.message),
    )

    const element = container.current!
    return () => {
      cancelled = true
      clearTimeout(pauseTimer)
      player.current?.destroy()
      player.current = null
      element.replaceChildren()
      setReady(false)
    }
  }, [])

  // 2. Nowa piosenka: ładujemy ją, ale nie puszczamy.
  useEffect(() => {
    setError('')
    setHint(null)
    if (ready && videoId) cue(videoId, latest.current.song!.position)
  }, [ready, videoId])

  // Miejsce startu poprawione w piosence, która dopiero czeka: ładujemy ją od nowa.
  const startAt = options.song?.startAt
  const known = useRef({ videoId, startAt })
  useEffect(() => {
    const before = known.current
    known.current = { videoId, startAt }
    if (before.videoId !== videoId || before.startAt === startAt) return
    if (ready && videoId && latest.current.waiting && notStarted()) cue(videoId, startAt!)
  }, [ready, videoId, startAt])

  // 3. Serwer decyduje, czy film ma grać.
  useEffect(() => {
    if (!ready || !videoId) return
    if (musicOn) {
      startPlayer()
      return
    }
    noteCommand(false)
    if (!notStarted()) player.current!.pauseVideo()
  }, [ready, videoId, musicOn])

  // 4. Meldunki dla serwera.
  useEffect(() => {
    if (!ready || !videoId) return
    let lastTime = -1
    let lastMove = 0
    let lastSent = 0
    let lastPlaying = false
    let silentSince = performance.now()

    const timer = setInterval(() => {
      const now = performance.now()
      const time = player.current!.getCurrentTime()
      if (time !== lastTime) {
        lastTime = time
        lastMove = now
      }
      // Sam stan "odtwarza" nie wystarcza. Czas filmu musi się też posuwać.
      const playing =
        !switching.current &&
        player.current!.getPlayerState() === PlayerState.Playing && now - lastMove < STALL_MS

      if (playing || !latest.current.musicOn) silentSince = now
      else if (now - silentSince > STUCK_MS) setHint((current) => current ?? 'stuck')

      if (playing !== lastPlaying || now - lastSent >= REPORT_MS) {
        lastPlaying = playing
        lastSent = now
        latest.current.onReport({ videoId, playing, position: position() })
      }
    }, SAMPLE_MS)
    return () => clearInterval(timer)
  }, [ready, videoId])

  /**
   * Puszcza film od razu w chwili kliknięcia, bez czekania na serwer.
   * Safari pozwala włączyć dźwięk tylko w bezpośredniej reakcji na kliknięcie.
   */
  const playNow = startPlayer

  /** Przewija o podaną liczbę sekund. Nie zmienia punktów ani tego, czy muzyka gra. */
  function seekBy(seconds: number) {
    if (!player.current || !videoId) return
    const duration = player.current.getDuration()
    const end = duration > 0 ? duration - 1 : Infinity
    const target = Math.min(Math.max(0, position() + seconds), end)
    // seekTo na filmie, który nie ruszył, od razu by go puściło. Dlatego ładujemy go od nowa.
    if (notStarted()) cue(videoId, target)
    else {
      // Przy przewijaniu film na moment staje. To nie jest kliknięcie pauzy.
      noteCommand(musicOn)
      player.current.seekTo(target, true)
    }
  }

  return { container, ready, error, hint, playNow, seekBy }
}
