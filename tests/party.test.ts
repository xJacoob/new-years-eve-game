import type { AddressInfo } from 'node:net'
import { io, type Socket } from 'socket.io-client'
import { afterEach, expect, it, vi } from 'vitest'
import { createApp } from '../server/app.ts'
import type { HostState, PhoneState, TvState } from '../shared/types.ts'
import { temporaryStateFile } from './helpers.ts'

// Cała impreza w przyspieszeniu: 40 piosenek, 9 telefonów i restart serwera w połowie.

const songs = Array.from({ length: 40 }, (_, i) => {
  const videoId = `piosenka${String(i + 1).padStart(3, '0')}`
  return { videoId, title: `Tytuł ${i + 1}`, artist: 'Ktoś', url: `https://youtu.be/${videoId}` }
})

let app: Awaited<ReturnType<typeof createApp>>
let sockets: Socket[] = []
afterEach(async () => {
  sockets.forEach((socket) => socket.disconnect())
  await app.close()
})

async function startServer(stateFile: string, port = 0) {
  app = await createApp({ dev: false, cacheName: '-', stateFile, problems: [], songs })
  await new Promise<void>((resolve) => app.http.listen(port, '127.0.0.1', resolve))
  return (app.http.address() as AddressInfo).port
}

it('40 piosenek, 9 graczy i restart w połowie: punkty zgadzają się co do jednego', async () => {
  const stateFile = temporaryStateFile()
  const port = await startServer(stateFile)

  function open<State>(channel: string) {
    let token: string | undefined
    const socket = io(`http://127.0.0.1:${port}${channel}`, {
      forceNew: true,
      reconnectionDelay: 50,
      reconnectionDelayMax: 100,
      auth: (send) => send({ token }),
    })
    sockets.push(socket)
    const screen = { socket, state: null as State | null, setToken: (t: string) => (token = t) }
    socket.on('state', (state: State) => (screen.state = state))
    return screen
  }

  const tv = open<TvState>('/tv')
  const host = open<HostState>('/host')
  const phones = await Promise.all(
    Array.from({ length: 9 }, async (_, i) => {
      const phone = open<PhoneState>('/')
      phone.setToken((await phone.socket.emitWithAck('join', `Gracz ${i}`)).token)
      return phone
    }),
  )
  const expected = new Map(phones.map((_, i) => [`Gracz ${i}`, 0]))
  const until = (check: () => void) => vi.waitFor(check, { timeout: 4000, interval: 5 })
  const phase = (name: string) => until(() => expect(host.state?.phase).toBe(name))

  host.socket.emit('start')
  for (let n = 1; n <= songs.length; n++) {
    await until(() => expect(host.state).toMatchObject({ phase: 'ready', songNumber: n }))
    const play = async () => {
      host.socket.emit('play')
      await phase('playing')
    }
    const buzzAll = async () => {
      host.socket.emit('report', { videoId: songs[n - 1]!.videoId, playing: true, position: 1 })
      await until(() => expect(phones.some((p) => p.state?.status === 'buzz')).toBe(true))
      phones.forEach((phone) => phone.socket.emit('buzz', n))
      await phase('answering')
      return host.state!.answering!
    }
    await play()

    if (n === 20) {
      await buzzAll()
      await app.close() // serwer pada, gdy ktoś odpowiada
      await startServer(stateFile, port)
      await until(() => expect([host, tv, ...phones].every((s) => s.socket.connected)).toBe(true))
      await until(() => expect(host.state?.players.every((p) => p.connected)).toBe(true))
      expect(host.state?.phase).toBe('answering')
      host.socket.emit('wrong')
      await phase('playing')
    }

    if (n % 5 === 0) {
      host.socket.emit('reveal')
    } else {
      const loser = await buzzAll()
      host.socket.emit('wrong')
      await phase('playing')
      const winner = await buzzAll()
      expect(winner).not.toBe(loser)
      expected.set(winner, expected.get(winner)! + host.state!.points)
      host.socket.emit('correct')
    }
    await phase('revealed')
    host.socket.emit(n < songs.length ? 'next' : 'finish')
  }

  await until(() => expect(tv.state?.phase).toBe('podium'))
  expect(Object.fromEntries(tv.state!.players.map((p) => [p.name, p.score]))).toEqual(
    Object.fromEntries(expected),
  )
  expect(tv.state!.players.reduce((sum, p) => sum + p.score, 0)).toBeGreaterThan(20_000)
}, 40_000)
