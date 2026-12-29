import { writeFileSync } from 'node:fs'
import type { AddressInfo } from 'node:net'
import path from 'node:path'
import { io } from 'socket.io-client'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../server/app.ts'
import { Game, newGame, type Player } from '../server/game.ts'
import { Playlists } from '../server/playlist.ts'
import { viewForTv } from '../server/views.ts'
import type { HostState, PlaylistView, TvState } from '../shared/types.ts'
import { temporaryStateFile } from './helpers.ts'

const song = (letter: string) => {
  const videoId = letter.repeat(11)
  return { videoId, title: `Tytuł ${letter}`, artist: 'Ktoś', url: `https://youtu.be/${videoId}` }
}
const list = (letters: string) => [...letters].map(song)
const id = (letter: string) => letter.repeat(11)
const ania: Player = { id: 'Ania', token: 't', name: 'Ania', score: 0, seat: 0, thought: '', thoughtHidden: false }

let time: number
let game: Game
let playlists: Playlists
const order = () => game.songs.map((s) => s.videoId[0]).join('')

function win() {
  game.play()
  const report = { videoId: game.state.songId!, playing: true, position: 5 }
  game.report(report)
  time += 2000
  game.report(report)
  game.buzz('Ania')
  game.correct()
}

beforeEach(() => {
  time = 0
  game = new Game({ ...newGame(), players: [{ ...ania }] }, list('abcde'), () => time)
  playlists = new Playlists(game, [], () => 0)
})

describe('zmiany playlisty w poczekalni', () => {
  it('dodaje bez powtórek, usuwa i przesuwa', () => {
    expect(playlists.add(list('afg'))).toBe(true)
    expect(order()).toBe('abcdefg')
    expect(playlists.add(list('ab'))).toBe(false)
    expect(playlists.remove(id('c'))).toBe(true)
    expect(playlists.move(id('g'), 0)).toBe(true)
    expect(playlists.move(id('a'), 99)).toBe(true)
    expect(order()).toBe('gbdefa')
    expect(playlists.move(id('z'), 0)).toBe(false)
    expect(playlists.move(id('b'), NaN)).toBe(false)
  })

  it('mieszanie niczego nie gubi', () => {
    playlists.shuffle()
    expect(order()).not.toBe('abcde')
    expect([...order()].sort().join('')).toBe('abcde')
  })

  it('pusta playlista nie psuje gry', () => {
    playlists.clear()
    expect(game.start()).toBe(false)
    expect(game.next()).toBe(false)
    expect(viewForTv(game, () => true)).toMatchObject({ phase: 'lobby', songNumber: 0, songCount: 0 })
    playlists.add(list('x'))
    expect(game.start()).toBe(true)
  })
})

describe('zmiany w trakcie gry', () => {
  beforeEach(() => {
    game.start()
    win()
    game.next()
  })

  it('zagranych i bieżącej nie da się usunąć, przesunąć ani wyprzedzić', () => {
    expect(playlists.remove(id('a'))).toBe(false)
    expect(playlists.remove(id('b'))).toBe(false)
    expect(playlists.move(id('a'), 3)).toBe(false)
    playlists.move(id('e'), 0)
    expect(order()).toBe('abecd')
    playlists.shuffle()
    expect(order().slice(0, 2)).toBe('ab')
  })

  it('czyszczenie i wczytanie zostawiają zagrane, punkty i trwającą rundę', () => {
    playlists.save('Pierwsza')
    game.play()
    game.report({ videoId: id('b'), playing: true, position: 1 })
    playlists.clear()
    expect(order()).toBe('ab')
    expect(game).toMatchObject({ songNumber: 2, clockRunning: true })
    expect(viewForTv(game, () => true).songCount).toBe(2)
    playlists.load('pierwsza')
    expect(order()).toBe('abcde')
    expect(game.state.players[0]!.score).toBe(920)
    expect(game.buzz('Ania')).toBe(true)
  })

  it('po "Poprzedniej" zagrana dalej na liście też jest nietykalna, a niezagrana nie', () => {
    win()
    game.next()
    game.previous()
    game.previous()
    expect(game.songNumber).toBe(1)
    playlists.clear()
    expect(order()).toBe('ab')
  })

  it('po ostatniej piosence można dodać następną, także z podium', () => {
    playlists.clear()
    expect(game.next()).toBe(false)
    game.finish()
    playlists.add(list('x'))
    game.resume()
    expect(game.next()).toBe(true)
    expect(game.songNumber).toBe(3)
  })

  it('po nowej grze można ruszać wszystko', () => {
    game.reset(true)
    playlists.clear()
    expect(order()).toBe('')
    playlists.undo()
    expect(order()).toBe('abcde')
  })
})

describe('cofanie', () => {
  it('cofa zmiany po kolei', () => {
    playlists.clear()
    playlists.add(list('x'))
    expect(playlists.view().undo).toBe('dodanie')
    playlists.undo()
    playlists.undo()
    expect(order()).toBe('abcde')
    expect(playlists.view().undo).toBeNull()
    expect(playlists.undo()).toBe(false)
  })

  it('nie powiela piosenek zagranych w międzyczasie', () => {
    playlists.move(id('e'), 0)
    game.start()
    win()
    playlists.undo()
    expect(order()).toBe('eabcd')
  })

  it('wyczyszczenie przed "Nową grą" da się cofnąć w całości', () => {
    game.start()
    playlists.clear()
    game.reset(true)
    playlists.undo()
    expect(order()).toBe('abcde')
  })
})

describe('zapisane playlisty', () => {
  it('nadpisuje tę samą nazwę, odrzuca pustą i pozwala usunąć', () => {
    expect(playlists.save('  ')).toBe(false)
    expect(playlists.save(5)).toBe(false)
    playlists.save(' Rap ')
    playlists.remove(id('a'))
    playlists.save('rap')
    expect(playlists.view().saved).toEqual([{ name: 'Rap', count: 4 }])
    expect(playlists.load('inna')).toBe(false)
    expect(playlists.forget('Rap')).toBe(true)
    expect(playlists.saved).toEqual([])
  })

  it('późniejsze zmiany playlisty nie zmieniają zapisu', () => {
    playlists.save('Rap')
    playlists.clear()
    playlists.load('Rap')
    expect(order()).toBe('abcde')
  })
})

describe('serwer', () => {
  async function run(stateFile: string, songs = list('abc')) {
    const app = await createApp({ dev: false, cacheName: '-', stateFile, problems: ['stary błąd'], songs })
    await new Promise<void>((resolve) => app.http.listen(0, '127.0.0.1', resolve))
    const base = `http://127.0.0.1:${(app.http.address() as AddressInfo).port}`
    const connect = (channel: string) => {
      const socket = io(base + channel, { forceNew: true, reconnection: false })
      const seen = { socket, messages: [] as unknown[] }
      socket.onAny((...message) => seen.messages.push(message))
      return seen
    }
    const host = connect('/host')
    const view = { playlist: null as PlaylistView | null, state: null as HostState | null }
    host.socket.on('playlist', (playlist) => (view.playlist = playlist))
    host.socket.on('state', (state) => (view.state = state))
    await vi.waitFor(() => expect(view.state).not.toBeNull())
    return { app, connect, host: host.socket, view }
  }

  it('songs.ts jest playlistą startową tylko za pierwszym razem, a zmiany przetrwają restart', async () => {
    const stateFile = temporaryStateFile()
    const first = await run(stateFile)
    expect(first.view.playlist).toMatchObject({ songs: list('abc'), saved: [{ name: 'Startowa', count: 3 }] })
    expect(first.view.state?.problems).toEqual(['stary błąd'])
    first.host.emit('removeSong', id('a'))
    first.host.emit('savePlaylist', 'Moja')
    first.host.emit('start')
    first.host.emit('newGame', false)
    await vi.waitFor(() => expect(first.view.playlist?.saved).toHaveLength(2))
    first.host.disconnect()
    await first.app.close()

    const second = await run(stateFile, list('xyz'))
    expect(second.view.playlist?.songs).toEqual(list('bc'))
    expect(second.view.playlist?.saved.map((s) => s.name)).toEqual(['Startowa', 'Moja'])
    expect(second.view.state?.problems).toEqual([])
    second.host.disconnect()
    await second.app.close()
  })

  it('uszkodzony plik playlist nie blokuje startu', async () => {
    const stateFile = temporaryStateFile()
    writeFileSync(path.join(path.dirname(stateFile), 'playlists.json'), '{zepsute')
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {})
    const { app, host, view } = await run(stateFile)
    quiet.mockRestore()
    expect(view.playlist?.songs).toHaveLength(3)
    host.disconnect()
    await app.close()
  })

  it('licznik na telewizorze zmienia się od razu, ale tytuły tam nie trafiają', async () => {
    const { app, connect, host } = await run(temporaryStateFile())
    const [tv, phone] = [connect('/tv'), connect('/')]
    let tvState: TvState | null = null
    tv.socket.on('state', (state) => (tvState = state))
    await phone.socket.emitWithAck('join', 'Ania')
    host.emit('start')
    host.emit('removeSong', id('c'))
    await vi.waitFor(() => expect(tvState).toMatchObject({ songNumber: 1, songCount: 2 }))
    host.emit('undoPlaylist')
    await vi.waitFor(() => expect(tvState).toMatchObject({ songCount: 3 }))

    // Telefon i telewizor nie mogą sterować playlistą.
    phone.socket.emit('clearPlaylist')
    tv.socket.emit('clearPlaylist')
    await new Promise((resolve) => setTimeout(resolve, 100))
    expect(tvState).toMatchObject({ songCount: 3 })
    const received = JSON.stringify([tv.messages, phone.messages])
    for (const { title, videoId } of list('abc')) {
      expect(received).not.toContain(title)
      expect(received).not.toContain(videoId)
    }
    for (const { socket } of [tv, phone]) socket.disconnect()
    host.disconnect()
    await app.close()
  })
})
