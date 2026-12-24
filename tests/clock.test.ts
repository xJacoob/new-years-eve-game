import { writeFileSync } from 'node:fs'
import { beforeEach, describe, expect, it } from 'vitest'
import { Game, newGame, newRound, pointsAfter, type GameState } from '../server/game.ts'
import type { CheckedSong } from '../server/songs.ts'
import { loadGame, saveGame } from '../server/storage.ts'
import { temporaryStateFile } from './helpers.ts'

const song = (videoId: string, startAt?: number): CheckedSong => ({
  videoId, startAt, title: `T-${videoId}`, artist: 'A', url: `https://youtu.be/${videoId}`,
})
const A = song('aaaaaaaaaaa', 30)
const B = song('bbbbbbbbbbb')

let time: number
let game: Game
const create = (state: GameState = newGame(), songs = [A, B]) => new Game(state, songs, () => time)

/** Panel melduje co pół sekundy, jak prawdziwy. */
function music(playing: boolean, ms: number, position = 0) {
  for (let left = ms; left > 0; left -= 500) {
    game.report({ videoId: A.videoId, playing, position })
    time += Math.min(left, 500)
  }
  game.report({ videoId: A.videoId, playing, position })
}

beforeEach(() => {
  time = 5000
  game = create()
})

describe('wzór na punkty', () => {
  it.each([[0, 1000], [999, 1000], [1000, 960], [2000, 920], [22_999, 120], [23_000, 100], [600_000, 100]])(
    'po %i ms jest %i pkt',
    (ms, points) => expect(pointsAfter(ms)).toBe(points),
  )
})

describe('zegar', () => {
  beforeEach(() => {
    game.start()
    game.play()
  })

  it('nie rusza od samego kliknięcia start, dopiero gdy muzyka gra', () => {
    time += 5000
    expect(game.elapsedMs).toBe(0)
    music(false, 3000) // film się ładuje albo leci reklama
    expect(game.elapsedMs).toBe(0)
    music(true, 2000)
    expect(game.elapsedMs).toBe(2000)
  })

  it('stoi podczas pauzy i rusza od tego samego miejsca', () => {
    music(true, 3000)
    game.pause()
    time += 10_000
    music(true, 1000) // spóźnione meldunki po pauzie nic nie zmieniają
    expect(game.elapsedMs).toBe(3000)
    game.play()
    music(true, 1000)
    expect(game.elapsedMs).toBe(4000)
  })

  it('stoi podczas ładowania w środku piosenki', () => {
    music(true, 2000)
    music(false, 4000)
    music(true, 1000)
    expect(game.elapsedMs).toBe(3000)
  })

  it('nie zależy od przewijania w żadną stronę', () => {
    music(true, 1000, 30)
    music(true, 1000, 200)
    music(true, 1000, 5)
    expect(game.elapsedMs).toBe(3000)
  })

  it('staje, gdy panel zamilknie', () => {
    music(true, 1000)
    time += 1000
    expect(game.checkPanel()).toBe(false)
    time += 2000
    expect(game.checkPanel()).toBe(true)
    const stopped = game.elapsedMs
    time += 60_000
    expect(game.elapsedMs).toBe(stopped)
  })

  it('ignoruje meldunek o innej piosence', () => {
    game.report({ videoId: B.videoId, playing: true, position: 0 })
    expect(game.clockRunning).toBe(false)
  })
})

describe('fazy', () => {
  it('start gry ładuje pierwszą piosenkę od startAt i czeka', () => {
    expect(game.play()).toBe(false)
    expect(game.start()).toBe(true)
    expect(game.state.phase).toBe('ready')
    expect(game.round).toEqual(newRound(30))
    expect(game.start()).toBe(false)
  })

  it('bez piosenek nie da się zacząć', () => expect(create(newGame(), []).start()).toBe(false))
})

describe('restart serwera', () => {
  it('zachowuje punkty i pozycję, a grająca piosenka wraca jako pauza', () => {
    const file = temporaryStateFile()
    game.start()
    game.play()
    music(true, 7000, 37)
    game.settleClock()
    saveGame(file, game.state)

    const after = create(loadGame(file))
    expect(after.state.phase).toBe('paused')
    expect(after.elapsedMs).toBe(7000)
    expect(after.round?.position).toBe(37)
  })

  it('wczytuje zapis z etapu 2, w którym byli tylko gracze', () => {
    const file = temporaryStateFile()
    const players = [{ id: '1', token: 't', name: 'Ania', score: 0 }]
    writeFileSync(file, JSON.stringify({ version: 1, players }))
    expect(loadGame(file)).toEqual({ ...newGame(), players: [{ ...players[0], seat: 0, thought: '', thoughtHidden: false }] })
  })

  it('przechodzi na pierwszą piosenkę, gdy bieżącą usunięto z listy', () => {
    game.start()
    const after = create(game.state, [B])
    expect(after.song).toBe(B)
    expect(after.state.phase).toBe('ready')
  })
})
