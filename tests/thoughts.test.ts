import type { AddressInfo } from 'node:net'
import { io, type Socket } from 'socket.io-client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createApp } from '../server/app.ts'
import { loadGame } from '../server/storage.ts'
import type { HostState, PhoneState, TvState } from '../shared/types.ts'
import { temporaryStateFile } from './helpers.ts'

let app: Awaited<ReturnType<typeof createApp>>
let base: string
let file: string
let sockets: Socket[]

function screen<State>(channel: string) {
  const socket = io(base + channel, { forceNew: true, reconnection: false })
  sockets.push(socket)
  const seen = { socket, state: null as State | null, messages: [] as string[] }
  socket.onAny((...message) => seen.messages.push(JSON.stringify(message)))
  socket.on('state', (state) => (seen.state = state))
  return seen
}

beforeEach(async () => {
  sockets = []
  file = temporaryStateFile()
  app = await createApp({ dev: false, cacheName: '-', stateFile: file, problems: [], songs: [] })
  await new Promise<void>((resolve) => app.http.listen(0, '127.0.0.1', resolve))
  base = `http://127.0.0.1:${(app.http.address() as AddressInfo).port}`
})
afterEach(async () => {
  sockets.forEach((socket) => socket.disconnect())
  await app.close()
})

async function table() {
  const tv = screen<TvState>('/tv')
  const host = screen<HostState>('/host')
  const ania = screen<PhoneState>('/')
  const bartek = screen<PhoneState>('/')
  await ania.socket.emitWithAck('join', 'Ania')
  await bartek.socket.emitWithAck('join', 'Bartek')
  await vi.waitFor(() => expect(host.state?.players).toHaveLength(2))
  const id = host.state!.players[0]!.id
  return { tv, host, ania, bartek, id }
}
const shown = (state: TvState | null) => state?.players[0]?.thought

it('zdanie trafia na telewizor, ma najwyżej 40 znaków i zostaje w zapisie gry', async () => {
  const { tv, ania } = await table()
  ania.socket.emit('setThought', `  Kto   nie skacze\u0000, ${'ż'.repeat(60)}`)
  await vi.waitFor(() => expect(shown(tv.state)).toBeTruthy())
  expect(shown(tv.state)).toHaveLength(40)
  expect(shown(tv.state)).toMatch(/^Kto nie skacze , ż+$/)
  await vi.waitFor(() => expect(loadGame(file).players[0]!.thought).toBe(shown(tv.state)))
})

it('ukryte zdanie nie dochodzi do telewizora ani innych telefonów', async () => {
  const { tv, host, ania, bartek, id } = await table()
  ania.socket.emit('setThought', 'Tajne hasło')
  await vi.waitFor(() => expect(shown(tv.state)).toBe('Tajne hasło'))

  host.socket.emit('hideThought', id, true)
  await vi.waitFor(() => expect(shown(tv.state)).toBeNull())
  const after = tv.messages.length
  // Kolejne stany i nowo otwarty telewizor też go nie dostają.
  host.socket.emit('adjust', id, 100)
  const fresh = screen<TvState>('/tv')
  await vi.waitFor(() => expect(fresh.state?.players[0]?.score).toBe(100))
  expect([...tv.messages.slice(after - 1), ...fresh.messages].join()).not.toContain('Tajne')
  expect(bartek.messages.join()).not.toContain('Tajne')

  // Panel i autor widzą, co i dlaczego zniknęło.
  expect(host.state?.players[0]).toMatchObject({ thought: null, hiddenThought: 'Tajne hasło' })
  expect(ania.state).toMatchObject({ thought: 'Tajne hasło', thoughtHidden: true })

  // Tego samego zdania nie da się przepchnąć drugi raz, a prowadzący może je przywrócić.
  ania.socket.emit('setThought', 'Tajne hasło')
  host.socket.emit('adjust', id, 1)
  await vi.waitFor(() => expect(tv.state?.players[0]?.score).toBe(101))
  expect(shown(tv.state)).toBeNull()
  host.socket.emit('hideThought', id, false)
  await vi.waitFor(() => expect(shown(tv.state)).toBe('Tajne hasło'))
})

it('nowe zdanie po ukryciu pokazuje się od razu, a "Nowa gra" zostawia zdania graczy', async () => {
  const { tv, host, ania, id } = await table()
  ania.socket.emit('setThought', 'Pierwsze')
  await vi.waitFor(() => expect(shown(tv.state)).toBe('Pierwsze'))
  host.socket.emit('hideThought', id, true)
  await vi.waitFor(() => expect(shown(tv.state)).toBeNull())
  ania.socket.emit('setThought', 'Drugie')
  await vi.waitFor(() => expect(shown(tv.state)).toBe('Drugie'))
  host.socket.emit('newGame', true)
  await vi.waitFor(() => expect(tv.state?.phase).toBe('lobby'))
  expect(shown(tv.state)).toBe('Drugie')
})

it('telefon nie może ukrywać cudzych zdań', async () => {
  const { tv, ania, bartek, id } = await table()
  ania.socket.emit('setThought', 'Moje')
  await vi.waitFor(() => expect(shown(tv.state)).toBe('Moje'))
  bartek.socket.emit('hideThought', id, true)
  await bartek.socket.emitWithAck('join', 'Bartek')
  expect(shown(tv.state)).toBe('Moje')
})

it('wyłączone dźwięki telewizora przetrwają "Nową grę" i restart', async () => {
  const { tv, host } = await table()
  expect(tv.state?.sound).toBe(true)
  host.socket.emit('setTvSound', false)
  await vi.waitFor(() => expect(tv.state?.sound).toBe(false))
  host.socket.emit('newGame', true)
  await vi.waitFor(() => expect(tv.state?.phase).toBe('lobby'))
  expect(tv.state?.sound).toBe(false)
  await vi.waitFor(() => expect(loadGame(file).tvSound).toBe(false))
})
