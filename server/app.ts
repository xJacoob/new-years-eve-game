import { createServer } from 'node:http'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import express from 'express'
import { Server, type Namespace } from 'socket.io'
import type {
  HostEvents,
  HostRequests,
  JoinInfo,
  PhoneEvents,
  PhoneRequests,
  TvEvents,
} from '../shared/types.ts'
import { fullSeconds, Game } from './game.ts'
import { handleHost } from './host.ts'
import { isThisMac } from './network.ts'
import { handlePhones } from './players.ts'
import { startingLibrary } from './library.ts'
import { Playlists } from './playlist.ts'
import { loadGame, loadLibrary, loadPlaylists, saveFile, saveGame } from './storage.ts'
import type { CheckedSong } from './songs.ts'
import { viewForHost, viewForTv } from './views.ts'
import { lookUpSong } from './youtube.ts'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

const refusalPage = (port?: number) => `<!doctype html><html lang="pl"><meta charset="utf-8">
<meta name="viewport" content="width=device-width"><title>Brak dostępu</title>
<body style="font-family:system-ui;padding:2rem"><h1>Brak dostępu</h1>
<p>Panel prowadzącego działa tylko na Macu, pod adresem <b>http://localhost:${port}/host</b>.</p>
<p><a href="/">Przejdź do gry</a></p>`

type Options = {
  /** true: Vite podaje stronę na żywo. false: gotowa strona z folderu dist. */
  dev: boolean
  /**
   * Nazwa folderu na kopie bibliotek, które Vite przygotowuje w trybie dev.
   * Każdy uruchomiony egzemplarz musi mieć własny. Dwa egzemplarze w jednym folderze
   * kasują sobie pliki, a wtedy przeglądarka dostaje pustą stronę (błąd 504).
   */
  cacheName: string
  /** Plik, w którym zapisujemy graczy i punkty. Playlisty i biblioteka trafiają do tego samego folderu. */
  stateFile: string
  /** Piosenki z songs.ts i błędy w nich. Liczą się tylko przy pierwszym uruchomieniu. */
  problems: string[]
  songs: CheckedSong[]
  /** Pytanie do YouTube o nazwę filmu. Testy podstawiają własne, żeby nie używać internetu. */
  lookUp?: typeof lookUpSong
}

/** Największa wiadomość od przeglądarki. Biblioteka 1700 piosenek ma ok. 0,3 MB. */
const MAX_MESSAGE_BYTES = 5_000_000

/** Składa w całość stronę i Socket.IO na jednym serwerze HTTP. */
export async function createApp({ dev, cacheName, stateFile, problems, songs, lookUp = lookUpSong }: Options) {
  const app = express()
  const http = createServer(app)
  // Serwer co 5 s sprawdza, czy ekran żyje, i czeka 4 s na odpowiedź. Zgaszony telefon
  // jest więc oznaczony jako rozłączony najpóźniej po 9 s.
  const io = new Server(http, { pingInterval: 5000, pingTimeout: 4000, maxHttpBufferSize: MAX_MESSAGE_BYTES })
  const state = loadGame(stateFile)
  const playlistsFile = path.join(path.dirname(stateFile), 'playlists.json')
  const stored = loadPlaylists(playlistsFile)
  if (stored) problems = [] // songs.ts nie bierze już udziału w grze
  const game = new Game(state, stored?.current ?? songs)
  const playlists = new Playlists(
    game,
    stored?.saved ?? (songs.length > 0 ? [{ name: 'Startowa', songs }] : []),
  )
  const libraryFile = path.join(path.dirname(stateFile), 'library.json')
  const storedLibrary = loadLibrary(libraryFile)
  const library = storedLibrary ?? startingLibrary(songs)

  // --- Blokada panelu prowadzącego ---
  // Strona /host to pierwsza bramka. Ważniejsza jest druga, przy Socket.IO niżej,
  // bo to tamtędy popłyną tytuły piosenek.
  app.use((req, res, next) => {
    const isHostPage = /^\/host(\/|$)/i.test(req.path)
    if (isHostPage && !isThisMac(req.socket.remoteAddress)) {
      res.status(403).type('html').send(refusalPage(req.socket.localPort))
      return
    }
    next()
  })

  const host = io.of('/host') as Namespace<HostRequests, HostEvents>
  host.use((socket, next) => {
    // Adres samego połączenia. Nagłówkom nie ufamy, bo telefon może je podrobić.
    if (isThisMac(socket.request.socket.remoteAddress)) next()
    else next(new Error('Panel działa tylko na Macu prowadzącego'))
  })

  // --- Telewizor ---
  const tv = io.of('/tv') as Namespace<{}, TvEvents>
  let joinInfo: JoinInfo | null = null
  tv.on('connection', (socket) => {
    if (joinInfo) socket.emit('join', joinInfo)
    socket.emit('state', viewForTv(game, players.isConnected))
  })

  // --- Telefony ---
  const phones = io.of('/') as Namespace<PhoneRequests, PhoneEvents>
  const players = handlePhones(phones, game, (changed) => {
    if (changed) save()
    show()
  })

  // --- Panel ---
  handleHost(
    host,
    game,
    playlists,
    library,
    lookUp,
    {
      onChange() {
        save()
        show()
      },
      onPlaylistChange() {
        savePlaylists()
        host.emit('playlist', playlists.view())
        save()
        show()
      },
      onLibraryChange() {
        saveLibrary()
        host.emit('library', library.view())
      },
      onSkipAnimation: () => tv.emit('skipAnimation'),
    },
  )

  // --- Zapis i pokazywanie zmian ---
  let shownSecond = 0
  function show() {
    shownSecond = fullSeconds(game.elapsedMs)
    tv.emit('state', viewForTv(game, players.isConnected))
    host.emit('state', viewForHost(game, players.isConnected, problems))
    players.show()
  }

  let savedPosition = game.round?.position
  function save() {
    game.settleClock()
    savedPosition = game.round?.position
    trySaving('gry', () => saveGame(stateFile, state))
  }

  function savePlaylists() {
    trySaving('playlist', () =>
      saveFile(playlistsFile, { version: 1, current: game.songs, saved: playlists.saved }),
    )
  }
  if (!stored) savePlaylists()

  function saveLibrary() {
    trySaving('biblioteki', () => saveFile(libraryFile, { version: 1, songs: library.songs }))
  }
  if (!storedLibrary) saveLibrary()

  function trySaving(what: string, write: () => void) {
    try {
      write()
    } catch (error) {
      // Np. pełny dysk. Gra toczy się dalej z pamięci, tylko nie przetrwa restartu.
      console.error(`  ! Nie udało się zapisać ${what}: ${(error as Error).message}`)
    }
  }

  // Zegar gry. Zagląda 10 razy na sekundę, ale wysyła i zapisuje tylko wtedy,
  // gdy minęła kolejna pełna sekunda.
  const ticker = setInterval(() => {
    if (game.checkPanel() || fullSeconds(game.elapsedMs) !== shownSecond) {
      save()
      show()
    }
  }, 100)
  // Przewijanie na pauzie nie rusza zegara, więc pozycję filmu zapisujemy osobno.
  const positionSaver = setInterval(() => {
    if (game.round?.position !== savedPosition) save()
  }, 1000)

  // --- Strona ---
  let closePages = async () => {}
  if (dev) {
    const { createServer: createVite } = await import('vite')
    const vite = await createVite({
      configFile: path.join(ROOT, 'vite.config.ts'),
      cacheDir: path.join(ROOT, 'node_modules', '.vite', cacheName),
      server: { middlewareMode: true, ws: { server: http } },
      appType: 'spa',
    })
    app.use(vite.middlewares)
    closePages = () => vite.close()
  } else {
    const dist = path.join(ROOT, 'dist')
    app.use(express.static(dist))
    app.use((req, res, next) => {
      // Tylko adresy ekranów dostają stronę. Cała reszta to uczciwe 404.
      if (/^\/(tv|tv-prosty|host|podglad)\/?$/i.test(req.path)) res.sendFile('index.html', { root: dist })
      else next()
    })
  }

  return {
    http,
    problems,
    songCount: game.songs.length,
    setJoinInfo(info: JoinInfo) {
      joinInfo = info
      tv.emit('join', info)
    },
    async close() {
      clearInterval(ticker)
      clearInterval(positionSaver)
      await closePages()
      await io.close()
    },
  }
}
