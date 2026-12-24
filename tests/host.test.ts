import type { AddressInfo } from 'node:net'
import { io, type Socket } from 'socket.io-client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createApp } from '../server/app.ts'
import { checkSongs } from '../server/songs.ts'
import type { HostState, TvState } from '../shared/types.ts'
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

it('telewizor i telefon nie dostają nic, co zdradza piosenkę', async () => {
  const screens = [open('/tv'), open('/')]
  const host = open<HostState>('/host')
  for (const command of ['start', 'play', 'pause', 'play']) host.socket.emit(command)
  await vi.waitFor(() => expect(host.state?.phase).toBe('playing'))
  await new Promise((resolve) => setTimeout(resolve, 100))
  expect(JSON.stringify(host.messages)).toContain(songs[0]!.title) // test naprawdę szuka
  for (const screen of screens) {
    const received = JSON.stringify(screen.messages)
    expect(screen.messages.length).toBeGreaterThan(0)
    for (const { title, artist, url, videoId } of songs) {
      for (const secret of [title, artist, url, videoId]) expect(received).not.toContain(secret)
    }
  }
})
