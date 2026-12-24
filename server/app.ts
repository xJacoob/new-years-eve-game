import { createServer } from 'node:http'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import express from 'express'
import { Server, type Namespace } from 'socket.io'
import type { HostEvents, JoinInfo, TvEvents } from '../shared/types.ts'
import { isThisMac } from './network.ts'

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
  problems: string[]
  songCount: number
}

/** Składa w całość stronę i Socket.IO na jednym serwerze HTTP. */
export async function createApp({ dev, cacheName, problems, songCount }: Options) {
  const app = express()
  const http = createServer(app)
  const io = new Server(http)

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

  const host = io.of('/host') as Namespace<{}, HostEvents>
  host.use((socket, next) => {
    // Adres samego połączenia. Nagłówkom nie ufamy, bo telefon może je podrobić.
    if (isThisMac(socket.request.socket.remoteAddress)) next()
    else next(new Error('Panel działa tylko na Macu prowadzącego'))
  })
  host.on('connection', (socket) => {
    socket.emit('songs', { count: songCount, problems })
  })

  // --- Telewizor ---
  const tv = io.of('/tv') as Namespace<{}, TvEvents>
  let joinInfo: JoinInfo | null = null
  tv.on('connection', (socket) => {
    if (joinInfo) socket.emit('join', joinInfo)
  })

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
      if (/^\/(tv|host)\/?$/i.test(req.path)) res.sendFile('index.html', { root: dist })
      else next()
    })
  }

  return {
    http,
    setJoinInfo(info: JoinInfo) {
      joinInfo = info
      tv.emit('join', info)
    },
    async close() {
      await closePages()
      await io.close()
    },
  }
}
