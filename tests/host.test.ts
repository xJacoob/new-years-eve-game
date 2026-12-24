import type { AddressInfo } from 'node:net'
import { io, type Socket } from 'socket.io-client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createApp } from '../server/app.ts'
import { checkSongs } from '../server/songs.ts'
import type { HostState, PhoneState, TvState } from '../shared/types.ts'
import { songs as songList } from '../songs.ts'
import { temporaryStateFile } from './helpers.ts'

const { songs } = checkSongs(songList)
let app: Awaited<ReturnType<typeof createApp>>
let base: string
let sockets: Socket[]

beforeEach(async () => {
  sockets = []
  app = await createApp({ dev: false, cacheName: '-', stateFile: temporaryStateFile(), problems: [], songs })
  await new Promise<void>((resolve) => app.http.listen(0, '127.0.0.1', resolve))
  base = `http://127.0.0.1:${(app.http.address() as AddressInfo).port}`
})
afterEach(async () => {
  sockets.forEach((socket) => socket.disconnect())
  await app.close()
})

function open<State>(channel: string) {
  const socket = io(base + channel, { forceNew: true, reconnection: false })
  sockets.push(socket)
  const screen = { socket, messages: [] as unknown[], state: null as State | null }
  socket.onAny((...message) => screen.messages.push(message))
  socket.on('state', (state: State) => (screen.state = state))
  return screen
}

it('punkty spadają na telewizorze, a stop z panelu je zatrzymuje', async () => {
  const tv = open<TvState>('/tv')
  const host = open<HostState>('/host')
  host.socket.emit('start')
  await vi.waitFor(() => expect(host.state?.phase).toBe('ready'))
  expect(host.state?.song?.title).toBe(songs[0]!.title)

  host.socket.emit('play')
  const report = { videoId: songs[0]!.videoId, playing: true, position: 1 }
  const reporting = setInterval(() => host.socket.emit('report', report), 200)
  await vi.waitFor(() => expect(tv.state).toMatchObject({ seconds: 2, points: 920 }), 4000)
  clearInterval(reporting)

  host.socket.emit('pause')
  await vi.waitFor(() => expect(tv.state).toMatchObject({ phase: 'paused', running: false }))
})

it('zamknięcie panelu zatrzymuje muzykę i punkty', async () => {
  const tv = open<TvState>('/tv')
  const host = open<HostState>('/host')
  host.socket.emit('start')
  host.socket.emit('play')
  await vi.waitFor(() => expect(tv.state?.phase).toBe('playing'))
  host.socket.disconnect()
  await vi.waitFor(() => expect(tv.state?.phase).toBe('paused'))
})

it('steruje tylko ostatnio otwarty panel', async () => {
  const first = open<HostState>('/host')
  await vi.waitFor(() => expect(first.state).not.toBeNull())
  const second = open<HostState>('/host')
  await vi.waitFor(() => expect(first.socket.connected).toBe(false))
  expect(first.messages).toContainEqual(['replaced'])
  second.socket.emit('start')
  await vi.waitFor(() => expect(second.state?.phase).toBe('ready'))
})

it('z 9 zgłoszeń naraz wygrywa dokładnie jedno', async () => {
  const tv = open<TvState>('/tv')
  const host = open<HostState>('/host')
  const phones = await Promise.all(
    Array.from({ length: 9 }, async (_, i) => {
      const phone = open<PhoneState>('/')
      await phone.socket.emitWithAck('join', `Gracz ${i + 1}`)
      return phone
    }),
  )
  phones[0]!.socket.emit('buzz', 1) // za wcześnie: muzyka nie gra
  host.socket.emit('start')
  host.socket.emit('play')
  host.socket.emit('report', { videoId: songs[0]!.videoId, playing: true, position: 0 })
  await vi.waitFor(() => expect(phones.every((p) => p.state?.status === 'buzz')).toBe(true))

  phones[0]!.socket.emit('buzz', 7) // spóźnione, z innej piosenki
  await new Promise((resolve) => setTimeout(resolve, 50))
  expect(tv.state?.answering).toBeNull()

  phones.forEach((phone) => phone.socket.emit('buzz', 1))
  await vi.waitFor(() => expect(phones.every((p) => p.state?.status !== 'buzz')).toBe(true))
  const statuses = phones.map((p) => p.state?.status)
  expect(statuses.filter((s) => s === 'answering')).toHaveLength(1)
  expect(statuses.filter((s) => s === 'other')).toHaveLength(8)
  const winner = phones.find((p) => p.state?.status === 'answering')!
  expect(tv.state).toMatchObject({ answering: winner.state!.name, running: false, points: 1000 })
})

it('usunięty gracz wraca na ekran z imieniem i może dołączyć od nowa', async () => {
  const host = open<HostState>('/host')
  const [ania, bartek] = [open<PhoneState>('/'), open<PhoneState>('/')]
  await ania.socket.emitWithAck('join', 'Ania')
  await bartek.socket.emitWithAck('join', 'Bartek')
  await vi.waitFor(() => expect(host.state?.players).toHaveLength(2))

  host.socket.emit('removePlayer', host.state!.players.find((p) => p.name === 'Ania')!.id)
  await vi.waitFor(() => expect(ania.state).toBeNull())
  expect(bartek.state?.name).toBe('Bartek')
  expect(await ania.socket.emitWithAck('join', 'Ania')).toMatchObject({ ok: true })
  await vi.waitFor(() => expect(host.state?.players).toHaveLength(2))

  host.socket.emit('newGame', false)
  await vi.waitFor(() => expect([ania.state, bartek.state]).toEqual([null, null]))
  expect(host.state?.players).toEqual([])
})

it('listę piosenek do sprawdzenia dostaje tylko panel', async () => {
  const host = open<HostState>('/host')
  const list = await host.socket.emitWithAck('getSongs')
  expect(list).toHaveLength(songs.length)
  expect(list[1]).toMatchObject({ number: 2, videoId: songs[1]!.videoId, title: songs[1]!.title })
  for (const channel of ['/', '/tv']) {
    await expect(open(channel).socket.timeout(300).emitWithAck('getSongs')).rejects.toThrow()
  }
})

it('dziwne meldunki nie psują gry', async () => {
  const host = open<HostState>('/host')
  host.socket.emit('start')
  const videoId = songs[0]!.videoId
  for (const bad of [undefined, null, 5, {}, { videoId, playing: 1, position: 0 }, { videoId, playing: true, position: -1 }]) {
    host.socket.emit('report', bad)
  }
  host.socket.emit('play')
  await vi.waitFor(() => expect(host.state?.phase).toBe('playing'))
  expect(host.state?.running).toBe(false)
})

it('przed odsłonięciem telewizor i telefon nie dostają nic, co zdradza piosenkę', async () => {
  const phone = open<PhoneState>('/')
  const tv = open<TvState>('/tv')
  const screens = [tv, phone]
  const host = open<HostState>('/host')
  await phone.socket.emitWithAck('join', 'Ania')
  const report = { videoId: songs[0]!.videoId, playing: true, position: 0 }
  const buzz = async () => {
    host.socket.emit('report', report)
    await vi.waitFor(() => expect(phone.state?.status).toBe('buzz'))
    phone.socket.emit('buzz', 1)
    await vi.waitFor(() => expect(host.state?.phase).toBe('answering'))
  }
  for (const command of ['start', 'play', 'pause', 'play']) host.socket.emit(command)
  await vi.waitFor(() => expect(host.state?.phase).toBe('playing'))
  await buzz()
  host.socket.emit('wrong')
  await vi.waitFor(() => expect(phone.state?.status).toBe('locked'))
  host.socket.emit('undo')
  await vi.waitFor(() => expect(phone.state?.status).toBe('answering'))
  await new Promise((resolve) => setTimeout(resolve, 100))
  expect(JSON.stringify(host.messages)).toContain(songs[0]!.title) // test naprawdę szuka
  for (const screen of screens) {
    const received = JSON.stringify(screen.messages)
    expect(screen.messages.length).toBeGreaterThan(0)
    for (const { title, artist, url, videoId } of songs) {
      for (const secret of [title, artist, url, videoId]) expect(received).not.toContain(secret)
    }
  }

  host.socket.emit('correct')
  await vi.waitFor(() => expect(tv.state?.answer).toMatchObject({ title: songs[0]!.title, winner: 'Ania' }))
  host.socket.emit('undo')
  await vi.waitFor(() => expect(tv.state).toMatchObject({ phase: 'answering', answer: null }))
})
