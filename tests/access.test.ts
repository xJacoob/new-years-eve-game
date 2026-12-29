import type { AddressInfo } from 'node:net'
import { io } from 'socket.io-client'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createApp } from '../server/app.ts'
import { findLanAddress } from '../server/network.ts'
import { checkSongs } from '../server/songs.ts'
import { songs } from '../songs.ts'
import { temporaryStateFile } from './helpers.ts'

// Udajemy telefon: łączymy się przez adres Wi-Fi Maca zamiast przez localhost.
const lan = findLanAddress()

const tryHostSocket = (base: string) =>
  new Promise<string>((resolve) => {
    const socket = io(`${base}/host`, { reconnection: false, forceNew: true })
    const finish = (result: string) => {
      socket.disconnect()
      resolve(result)
    }
    socket.on('connect', () => finish('wpuszczony'))
    socket.on('connect_error', () => finish('odrzucony'))
  })

describe('dostęp do panelu i piosenek (tryb dev)', () => {
  let app: Awaited<ReturnType<typeof createApp>>
  let port: number

  beforeAll(async () => {
    app = await createApp({ dev: true, cacheName: 'testy', stateFile: temporaryStateFile(), problems: [], songs: checkSongs(songs).songs })
    await new Promise<void>((resolve) => app.http.listen(0, '0.0.0.0', resolve))
    port = (app.http.address() as AddressInfo).port
  })
  afterAll(() => app.close())

  it('wszystkie skrypty strony naprawdę się ładują', async () => {
    // Sam kod 200 dla /tv nie wystarcza: HTML może dojść, a skrypty nie (pusta strona).
    const base = `http://localhost:${port}`
    const seen = new Set<string>()
    const queue = ['/src/main.tsx']
    while (queue.length > 0) {
      const url = queue.pop()!
      if (seen.has(url)) continue
      seen.add(url)
      const response = await fetch(base + url)
      expect(response.status, url).toBe(200)
      const code = await response.text()
      if (url.includes('/node_modules/')) continue
      // Zwykłe importy, importy samych plików i strony ładowane dopiero po wejściu (scena 3D).
      for (const [, next] of code.matchAll(/(?:from |import |import\()"(\/[^"]+)"/g)) queue.push(next!)
    }
    expect([...seen].some((url) => url.includes('react-dom'))).toBe(true)
    expect([...seen].some((url) => url.includes('/deps/three.js'))).toBe(true)
  })

  it('Mac wchodzi do panelu', async () => {
    const base = `http://localhost:${port}`
    expect((await fetch(`${base}/host`)).status).toBe(200)
    expect(await tryHostSocket(base)).toBe('wpuszczony')
  })

  it.skipIf(!lan)('telefon nie wchodzi do panelu', async () => {
    const base = `http://${lan}:${port}`
    const headers = { 'X-Forwarded-For': '127.0.0.1', Host: 'localhost' }
    for (const path of ['/host', '/host/', '/HOST', '/host/x']) {
      expect((await fetch(base + path, { headers })).status, path).toBe(403)
    }
    expect(await tryHostSocket(base)).toBe('odrzucony')
  })

  it.skipIf(!lan)('telefon nie pobierze listy piosenek', async () => {
    const base = `http://${lan}:${port}`
    const root = encodeURI(process.cwd())
    const paths = [
      '/songs.ts', '/../songs.ts', '/%2e%2e/songs.ts', '/data/state.json', '/data/playlists.json', '/data/library.json',
      `/@fs${root}/songs.ts`, `/@fs${root}/songs.ts?raw`, `/@fs${root}/songs.ts?import&raw`,
      `/@fs${root}/data/playlists.json`, `/@fs${root}/data/library.json?raw`, `/@fs${root}/data/playlists.json?raw`,
      `/@fs${root}/client/../songs.ts?url&inline`,
    ]
    for (const path of paths) {
      const body = await (await fetch(base + path)).text()
      for (const song of songs) {
        // Tytuł z jednego znaku, np. "@", jest w każdej stronie. Taką piosenkę zdradza link.
        if (song.title.length > 3) expect(body, path).not.toContain(song.title)
        expect(body, path).not.toContain(song.url)
      }
    }
  })
})
