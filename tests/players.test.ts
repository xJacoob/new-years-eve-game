import type { AddressInfo } from 'node:net'
import { io, type Socket } from 'socket.io-client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../server/app.ts'
import type { JoinReply, PhoneState, PublicPlayer } from '../shared/types.ts'
import { temporaryStateFile } from './helpers.ts'

let app: Awaited<ReturnType<typeof createApp>>
let base: string
let stateFile: string
let sockets: Socket[]

async function startServer() {
  app = await createApp({ dev: false, cacheName: '-', stateFile, problems: [], songs: [] })
  await new Promise<void>((resolve) => app.http.listen(0, '127.0.0.1', resolve))
  base = `http://127.0.0.1:${(app.http.address() as AddressInfo).port}`
}

function connect(channel: string, auth = {}) {
  const socket = io(base + channel, { forceNew: true, reconnection: false, auth })
  sockets.push(socket)
  return socket
}

/** Udaje telefon i czeka, aż serwer powie, czy go zna. */
async function phone(token?: string) {
  const socket = connect('/', { token })
  const me = await new Promise<PhoneState | null>((resolve) => socket.once('state', resolve))
  return { socket, me, join: (name: string): Promise<JoinReply> => socket.emitWithAck('join', name) }
}

/** Zbiera wszystko, co dostaje dany ekran. */
function screen(channel: string) {
  const messages: unknown[] = []
  let players: PublicPlayer[] = []
  const socket = connect(channel)
  socket.onAny((...message) => messages.push(message))
  socket.on('state', (state) => (players = state.players))
  return { messages, players: () => players }
}

beforeEach(async () => {
  sockets = []
  stateFile = temporaryStateFile()
  await startServer()
})
afterEach(async () => {
  sockets.forEach((socket) => socket.disconnect())
  await app.close()
})

const tokenOf = (reply: JoinReply) => (reply.ok ? reply.token : expect.fail(reply.error))

describe('telefony', () => {
  it('9 osób dołącza naraz i widać je na telewizorze', async () => {
    const tv = screen('/tv')
    const phones = await Promise.all(Array.from({ length: 9 }, () => phone()))
    const replies = await Promise.all(phones.map((p, i) => p.join(`Gracz ${i + 1}`)))
    expect(replies.every((reply) => reply.ok)).toBe(true)
    await vi.waitFor(() => expect(tv.players()).toHaveLength(9))
    expect(tv.players().every((p) => p.connected)).toBe(true)
  })

  it('z dwóch takich samych imion naraz wchodzi jedno', async () => {
    const [a, b] = await Promise.all([phone(), phone()])
    const replies = await Promise.all([a.join('Ola'), b.join('ola')])
    expect(replies.filter((reply) => reply.ok)).toHaveLength(1)
  })

  it('po odświeżeniu gracz wraca bez podawania imienia', async () => {
    const tv = screen('/tv')
    const before = await phone()
    const token = tokenOf(await before.join('Ania'))
    before.socket.disconnect()
    await vi.waitFor(() => expect(tv.players()[0]?.connected).toBe(false))
    const after = await phone(token)
    expect(after.me).toMatchObject({ name: 'Ania', score: 0 })
    await vi.waitFor(() => expect(tv.players()[0]?.connected).toBe(true))
    expect(tv.players()).toHaveLength(1)
  })

  it('gracz jest połączony, gdy nowa karta otworzy się przed zamknięciem starej', async () => {
    const tv = screen('/tv')
    const old = await phone()
    const token = tokenOf(await old.join('Ania'))
    await phone(token)
    old.socket.disconnect()
    await new Promise((resolve) => setTimeout(resolve, 100))
    expect(tv.players()).toMatchObject([{ name: 'Ania', connected: true }])
  })

  it('gracze wracają po restarcie serwera', async () => {
    const before = await phone()
    const token = tokenOf(await before.join('Ania'))
    await app.close()
    await startServer()
    const tv = screen('/tv')
    await vi.waitFor(() => expect(tv.players()).toMatchObject([{ name: 'Ania', connected: false }]))
    expect((await phone(token)).me?.name).toBe('Ania')
  })

  it('nieznany albo dziwny klucz prowadzi do ekranu z imieniem', async () => {
    for (const token of ['zmyślony', '', { $ne: null }, null]) {
      expect((await phone(token as string)).me).toBeNull()
    }
  })

  it('tajny klucz gracza nie trafia na telewizor ani do panelu', async () => {
    const screens = [screen('/tv'), screen('/host')]
    const token = tokenOf(await (await phone()).join('Ania'))
    for (const each of screens) {
      await vi.waitFor(() => expect(each.players()).toHaveLength(1))
      expect(JSON.stringify(each.messages)).not.toContain(token)
    }
  })
})
