import type { AddressInfo } from 'node:net'
import { io, type Socket } from 'socket.io-client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../server/app.ts'
import { Game, newGame } from '../server/game.ts'
import { editSong, Library, setStart, startingLibrary } from '../server/library.ts'
import { Playlists } from '../server/playlist.ts'
import { guessSong, lookUpSong } from '../server/youtube.ts'
import type { HostState, LibraryCategory, LibrarySong, PlaylistView } from '../shared/types.ts'
import { temporaryStateFile } from './helpers.ts'

const id = (letter: string) => letter.repeat(11)
const link = (letter: string) => `https://youtu.be/${id(letter)}`
const entry = (letter: string, more: object = {}) => ({ url: link(letter), title: `Tytuł ${letter}`, artist: 'Ktoś', ...more })
const song = (letter: string) => ({ ...entry(letter), videoId: id(letter) })
const file = (...categories: [string, unknown[]][]) =>
  JSON.stringify({ version: 1, categories: categories.map(([name, songs]) => ({ name, songs })) })

const names = (library: Library) =>
  Object.fromEntries(library.view().map(({ name, songs }) => [name, songs.map((s) => s.videoId[0]).join('')]))

describe('wczytywanie pliku', () => {
  it('czyta kategorie i pola nieobowiązkowe', () => {
    const library = new Library()
    const text = file(['Rap', [entry('a', { durationSec: 180, uncertain: true, startAt: 45 })]], ['Pop', [entry('b')]])
    expect(library.import(`\uFEFF${text}`)).toEqual({ ok: true, count: 2, skipped: [] })
    expect(names(library)).toEqual({ Rap: 'a', Pop: 'b' })
    expect(library.find(id('a'))).toMatchObject({ durationSec: 180, uncertain: true, startAt: 45 })
  })

  it('pomija błędne wpisy i mówi dlaczego', () => {
    const library = new Library()
    const report = library.import(
      file(
        ['Rap', [entry('a'), null, 5, entry('b', { url: 'zły' }), entry('c', { title: 7 }), entry('d', { startAt: '45' })]],
        ['Pop', [entry('a'), entry('e', { startAt: 200, durationSec: 100 }), entry('f', { startAt: null, durationSec: 'x' })]],
        ['', [entry('g')]],
      ),
    )
    expect(report).toMatchObject({ ok: true, count: 2 })
    expect(report.skipped).toHaveLength(8)
    expect(report.skipped.join()).toContain('już w bibliotece jako „Tytuł a” (Rap)')
    expect(names(library)).toEqual({ Rap: 'a', Pop: 'f' })
  })

  it.each(['', '{zepsute', 'null', '[]', '{"version":2,"categories":[]}', '{"version":1}', file(), file(['Rap', [{}]])])(
    'zły plik niczego nie zmienia: %s',
    (text) => {
      const library = startingLibrary([song('a')])
      expect(library.import(text).ok).toBe(false)
      expect(names(library)).toEqual({ Startowe: 'a' })
    },
  )

  it('ponowne wczytanie aktualizuje, usuwa brakujące i zostawia startowe', () => {
    const library = startingLibrary([song('s'), song('a')])
    library.import(file(['Rap', [entry('a'), entry('b')]]))
    expect(names(library)).toEqual({ Rap: 'ab', Startowe: 's' })
    library.import(file(['Pop', [entry('b', { title: 'Nowy' })]]))
    expect(names(library)).toEqual({ Pop: 'b', Startowe: 'as' })
    expect(library.find(id('b'))?.title).toBe('Nowy')
  })
})

describe('Popraw', () => {
  let library: Library
  let game: Game
  let playlists: Playlists
  const edit = (letter: string, data: unknown) => editSong({ library, playlists, game }, id(letter), data)

  beforeEach(() => {
    library = new Library()
    library.import(file(['Rap', ['a', 'b', 'c', 'd'].map((x) => entry(x, { uncertain: true, durationSec: 100 }))]))
    game = new Game(newGame(), [])
    playlists = new Playlists(game)
    playlists.add(['a', 'b', 'c'].map((x) => library.find(id(x))!))
    playlists.save('Zapis')
  })

  it('zmienia bibliotekę, playlistę i zapisane playlisty', () => {
    expect(edit('b', entry('x', { title: 'Dobry' }))).toEqual({ ok: true })
    expect(library.find(id('b'))).toBeUndefined()
    expect(library.find(id('x'))).toMatchObject({ title: 'Dobry', category: 'Rap' })
    expect(library.find(id('x'))?.uncertain).toBeUndefined()
    for (const songs of [game.songs, playlists.saved[0]!.songs]) {
      expect(songs.map((s) => s.videoId[0]).join('')).toBe('axc')
    }
  })

  it('"Cofnij" nie przywraca błędnego linku', () => {
    playlists.clear()
    edit('b', entry('x'))
    playlists.undo()
    expect(game.songs.map((s) => s.videoId[0]).join('')).toBe('axc')
  })

  it('poprawki wygrywają z plikiem, a niezmienione pola biorą się z pliku', () => {
    edit('a', entry('a', { title: 'Mój', startAt: 30 }))
    edit('b', entry('x'))
    const again = [entry('a', { title: 'Stary', artist: 'Nowy', uncertain: true, startAt: 5 }), entry('b', { uncertain: true })]
    expect(library.import(file(['Pop', again]))).toMatchObject({ ok: true, count: 2, skipped: [] })
    expect(library.find(id('a'))).toMatchObject({ title: 'Mój', artist: 'Nowy', startAt: 30, category: 'Pop' })
    expect(library.find(id('a'))?.uncertain).toBeUndefined()
    expect(names(library)).toEqual({ Pop: 'ax' })
    library.import(file(['Pop', again])) // i za trzecim razem też
    expect(names(library)).toEqual({ Pop: 'ax' })
  })

  it('skasowany start nie wraca z pliku', () => {
    library.import(file(['Rap', [entry('a', { startAt: 40 })]]))
    edit('a', entry('a'))
    library.import(file(['Rap', [entry('a', { startAt: 40 })]]))
    expect(library.find(id('a'))?.startAt).toBe(0)
  })

  it('odrzuca złe dane i film, który już jest', () => {
    for (const bad of [null, entry('a', { url: 'x' }), entry('a', { title: ' ' }), entry('a', { startAt: -1 }), entry('a', { startAt: 100 }), entry('b')]) {
      expect(edit('a', bad).ok).toBe(false)
    }
    expect(edit('z', entry('z')).ok).toBe(false)
    expect(library.find(id('a'))).toMatchObject(entry('a'))
  })

  it('w bieżącej piosence zmienia tytuł i start, ale nie link', () => {
    game.start()
    expect(edit('a', entry('x'))).toMatchObject({ ok: false })
    expect(edit('a', entry('a', { title: 'Mój', startAt: 30 }))).toEqual({ ok: true })
    expect(game.song).toMatchObject({ title: 'Mój', startAt: 30 })
    expect(game.round).toMatchObject({ position: 30, elapsedMs: 0 })
  })

  it('w grającej piosence nowy start nie przeskakuje filmu', () => {
    game.start()
    game.play()
    game.report({ videoId: id('a'), playing: true, position: 12 })
    edit('a', entry('a', { startAt: 30 }))
    expect(game.round?.position).toBe(12)
    expect(game.clockRunning).toBe(true)
  })
})

describe('Zacznij od tego miejsca', () => {
  it('zmienia sam start, wszędzie, i nie zdejmuje znacznika "niepewna"', () => {
    const library = new Library()
    const text = file(['Rap', [entry('a', { uncertain: true, durationSec: 100, startAt: 5 })]])
    library.import(text)
    const game = new Game(newGame(), [])
    const playlists = new Playlists(game)
    playlists.add(library.songs)
    game.start()
    expect(setStart({ library, playlists, game }, id('a'), 42)).toEqual({ ok: true })
    expect(game.song?.startAt).toBe(42)
    expect(game.round?.position).toBe(42)
    library.import(text)
    expect(library.find(id('a'))).toMatchObject({ startAt: 42, uncertain: true, durationSec: 100 })
    for (const bad of [-1, NaN, '5', 100]) expect(setStart({ library, playlists, game }, id('a'), bad).ok).toBe(false)
    expect(setStart({ library, playlists, game }, id('z'), 5).ok).toBe(false)
  })
})

describe('nowa piosenka z linku', () => {
  it.each([
    ['Lady Pank - Na co komu dziś (Official Video)', 'LadyPankVEVO', 'Na co komu dziś', 'Lady Pank'],
    ['Na co komu dziś', 'Lady Pank - Topic', 'Na co komu dziś', 'Lady Pank'],
    ['A-Ha – Take On Me [Official Video] [4K]', 'a-ha', 'Take On Me', 'A-Ha'],
    ['Halo (feat. Ktoś)', 'BeyoncéVEVO', 'Halo (feat. Ktoś)', 'Beyoncé'],
    ['(Official Video)', 'Kanał', '(Official Video)', 'Kanał'],
  ])('zgaduje z "%s"', (video, channel, title, artist) => {
    expect(guessSong(video, channel)).toEqual({ title, artist })
  })

  it('pyta YouTube i tłumaczy błędy', async () => {
    const answer = (status: number, body = {}) => vi.fn(async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch
    const good = answer(200, { title: 'Ktoś - Coś', author_name: 'Kanał' })
    expect(await lookUpSong(`${link('a')}?si=x`, good)).toEqual({
      ok: true, url: `https://www.youtube.com/watch?v=${id('a')}`, title: 'Coś', artist: 'Ktoś',
    })
    expect(vi.mocked(good).mock.calls[0]![0]).toContain('youtube.com/oembed')
    expect(await lookUpSong('https://zly.pl', good)).toMatchObject({ ok: false, manual: false })
    expect(good).toHaveBeenCalledTimes(1)
    for (const status of [401, 404]) expect(await lookUpSong(link('a'), answer(status))).toMatchObject({ ok: false, manual: false })
    for (const status of [500, 200]) expect(await lookUpSong(link('a'), answer(status))).toMatchObject({ ok: false, manual: true })
    const offline = vi.fn().mockRejectedValue(new Error('sieć'))
    expect(await lookUpSong(link('a'), offline)).toMatchObject({ ok: false, manual: true })
  })

  it('zostaje po wczytaniu pliku, a wpisane dane wygrywają', () => {
    const library = new Library()
    expect(library.addOwn(entry('a', { title: 'Moja' }))).toEqual({ ok: true })
    expect(library.addOwn(entry('a')).ok).toBe(false)
    expect(library.addOwn({ url: 'x' }).ok).toBe(false)
    library.import(file(['Rap', [entry('b')]]))
    expect(names(library)).toEqual({ Rap: 'b', 'Moje piosenki': 'a' })
    library.import(file(['Rap', [entry('a')]]))
    expect(library.songs).toHaveLength(1)
    expect(library.find(id('a'))).toMatchObject({ title: 'Moja', category: 'Rap' })
  })
})

describe('losowe z kategorii', () => {
  it('dodaje tyle, ile się da, i bez powtórek', () => {
    const library = new Library()
    library.import(file(['Rap', [entry('a'), entry('b'), entry('c')]], ['Pop', [entry('d')]]))
    const game = new Game(newGame(), [song('a')])
    const playlists = new Playlists(game)
    expect(playlists.addRandom(library.inCategory('Rap'), 1)).toBe(1)
    expect(playlists.addRandom(library.inCategory('Rap'), 10)).toBe(1)
    expect(playlists.addRandom(library.inCategory('Rap'), 10)).toBe(0)
    expect(game.songs.map((s) => s.videoId[0]).sort().join('')).toBe('abc')
    for (const bad of [0, -1, 1.5, NaN]) expect(playlists.addRandom(library.inCategory('Pop'), bad)).toBe(0)
  })
})

describe('serwer', () => {
  let app: Awaited<ReturnType<typeof createApp>>
  let sockets: Socket[] = []
  const start = async (stateFile: string) => {
    app = await createApp({ dev: false, cacheName: '-', stateFile, problems: [], songs: [song('s')],
      lookUp: async () => ({ ok: true, url: link('n'), title: 'Nowa', artist: 'Ktoś' }),
    })
    await new Promise<void>((resolve) => app.http.listen(0, '127.0.0.1', resolve))
  }
  const open = (channel: string) => {
    const socket = io(`http://127.0.0.1:${(app.http.address() as AddressInfo).port}${channel}`, { forceNew: true, reconnection: false })
    sockets.push(socket)
    const screen = { socket, messages: [] as unknown[], library: [] as LibraryCategory[], playlist: null as PlaylistView | null, state: null as HostState | null }
    socket.onAny((name: 'library' | 'playlist' | 'state', data) => {
      screen.messages.push(data)
      Object.assign(screen, { [name]: data })
    })
    return screen
  }
  const stop = async () => {
    sockets.forEach((socket) => socket.disconnect())
    sockets = []
    await app.close()
  }
  afterEach(stop)

  it('1700 piosenek wczytuje się w całości, nie rusza playlisty i przetrwa restart', async () => {
    const stateFile = temporaryStateFile()
    await start(stateFile)
    const host = open('/host')
    const many = Array.from({ length: 1700 }, (_, i) =>
      entry('a', { url: `https://www.youtube.com/watch?v=${String(i).padStart(11, '0')}`, title: `Utwór ${i} ${'ż'.repeat(30)}`, durationSec: 200 }),
    )
    const report = await host.socket.emitWithAck('importLibrary', file(['Duża', many]))
    expect(report).toEqual({ ok: true, count: 1700, skipped: [] })
    await vi.waitFor(() => expect(host.library.map((c) => [c.name, c.songs.length])).toEqual([['Duża', 1700], ['Startowe', 1]]))
    expect(host.playlist?.songs).toHaveLength(1)
    host.socket.emit('newGame', false)
    await stop()

    await start(stateFile)
    const again = open('/host')
    await vi.waitFor(() => expect(again.library[0]?.songs).toHaveLength(1700))
  })

  it('biblioteka jest tylko w panelu, a telewizor nie widzi dodanych tytułów', async () => {
    await start(temporaryStateFile())
    const [host, tv, phone] = [open('/host'), open('/tv'), open('/')]
    await phone.socket.emitWithAck('join', 'Ania')
    await host.socket.emitWithAck('importLibrary', file(['Rap', [entry('a'), entry('b')]]))
    host.socket.emit('start')
    host.socket.emit('addSong', id('a'))
    expect(await host.socket.emitWithAck('addRandom', 'Rap', 5)).toBe(1)
    expect(await host.socket.emitWithAck('editSong', id('a'), entry('a', { title: 'Inny tytuł' }))).toEqual({ ok: true })
    await vi.waitFor(() => expect(tv.state).toMatchObject({ songCount: 3 }))
    expect(await host.socket.emitWithAck('lookUpSong', link('a'))).toMatchObject({ ok: false, manual: false })
    const found = await host.socket.emitWithAck('lookUpSong', link('n'))
    expect(await host.socket.emitWithAck('addToLibrary', found)).toEqual({ ok: true })
    expect(await host.socket.emitWithAck('setStartAt', id('s'), 30)).toEqual({ ok: true })
    expect(host.state?.song).toMatchObject({ startAt: 30, position: 30 })
    expect(host.playlist?.songs.map((s) => s.title)).toEqual(['Tytuł s', 'Inny tytuł', 'Tytuł b'])

    for (const screen of [tv, phone]) {
      await expect(screen.socket.timeout(200).emitWithAck('importLibrary', file(['X', [entry('x')]]))).rejects.toThrow()
      await expect(screen.socket.timeout(200).emitWithAck('lookUpSong', link('n'))).rejects.toThrow()
      expect(screen.messages.length).toBeGreaterThan(0)
      const received = JSON.stringify(screen.messages)
      for (const secret of ['Nowa', 'Tytuł', 'tytuł', id('a'), id('b'), id('s')]) expect(received).not.toContain(secret)
    }
    const titles = host.library.flatMap((c) => c.songs.map((s: LibrarySong) => s.title))
    expect(titles).toEqual(['Inny tytuł', 'Tytuł b', 'Tytuł s', 'Nowa'])
  })
})
