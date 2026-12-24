import { beforeEach, describe, expect, it } from 'vitest'
import { Game, newGame, type Player } from '../server/game.ts'
import { loadGame, saveGame } from '../server/storage.ts'
import { viewForPhone, viewForTv } from '../server/views.ts'
import { temporaryStateFile } from './helpers.ts'

const song = (letter: string) => {
  const videoId = letter.repeat(11)
  return { videoId, title: `Tytuł ${letter}`, artist: 'Ktoś', url: `https://youtu.be/${videoId}` }
}
const songs = [song('a'), song('b'), song('c')]
const person = (name: string): Player => ({ id: name, token: `t-${name}`, name, score: 0, seat: 0, thought: '', thoughtHidden: false })

let time: number
let game: Game
const player = (id: string) => game.state.players.find((p) => p.id === id)!

function music(ms: number) {
  const report = { videoId: game.state.songId!, playing: true, position: 12 }
  game.report(report)
  time += ms
  game.report(report)
}
function win(id: string, ms: number) {
  game.play()
  music(ms)
  game.buzz(id)
  game.correct()
}

beforeEach(() => {
  time = 0
  const players = [person('Ania'), person('Bartek')]
  game = new Game({ ...newGame(), players }, songs, () => time)
  game.start()
})

describe('następna i poprzednia', () => {
  it('następna czeka na start z pełnymi punktami i bez blokad', () => {
    game.play()
    music(3000)
    game.buzz('Ania')
    game.wrong()
    expect(game.next()).toBe(true)
    expect(game).toMatchObject({ songNumber: 2, elapsedMs: 0, musicOn: false, clockRunning: false })
    expect(game.state.phase).toBe('ready')
    expect(viewForPhone(game, player('Ania')).status).toBe('wait')
    game.play()
    music(1000)
    expect(game.buzz('Ania')).toBe(true)
  })

  it('nie wychodzi poza listę ani nie działa, gdy ktoś odpowiada', () => {
    expect(game.previous()).toBe(false)
    game.next()
    game.next()
    expect(game.next()).toBe(false)
    expect(game.songNumber).toBe(3)
    game.play()
    music(1000)
    game.buzz('Ania')
    expect(game.previous()).toBe(false)
    expect(game.finish()).toBe(false)
  })

  it('nieodsłonięta zachowuje punkty, blokady i miejsce w filmie', () => {
    game.play()
    music(5000)
    game.buzz('Ania')
    game.wrong()
    game.next()
    game.previous()
    expect(game.state.phase).toBe('paused')
    expect(game.elapsedMs).toBe(5000)
    expect(game.round?.position).toBe(12)
    expect(viewForPhone(game, player('Ania')).status).toBe('locked')
  })

  it('odsłonięta pokazuje odpowiedź, ale nie daje punktów drugi raz', () => {
    win('Ania', 2000)
    game.next()
    expect(viewForTv(game, () => true).answer).toBeNull()
    game.previous()
    expect(game.musicOn).toBe(false)
    expect(viewForTv(game, () => true).answer).toMatchObject({ title: 'Tytuł a', winner: 'Ania', points: 920 })
    game.play()
    music(1000)
    expect(game.buzz('Bartek')).toBe(false)
    expect(game.correct()).toBe(false)
  })

  it('po zmianie piosenki nie da się cofnąć decyzji z poprzedniej', () => {
    win('Ania', 2000)
    game.next()
    expect(game.undo()).toBe(false)
    expect(player('Ania').score).toBe(920)
  })
})

describe('korekta punktów', () => {
  it('dodaje i odejmuje', () => {
    expect(game.adjust('Ania', 150)).toBe(true)
    expect(game.adjust('Ania', -50)).toBe(true)
    expect(player('Ania').score).toBe(100)
  })

  it.each([0, 1.5, NaN, Infinity, '5', null])('odrzuca %j', (points) => {
    expect(game.adjust('Ania', points as number)).toBe(false)
    expect(player('Ania').score).toBe(0)
  })

  it('przetrwa cofnięcie decyzji', () => {
    win('Ania', 2000)
    game.adjust('Ania', 30)
    game.undo()
    expect(player('Ania').score).toBe(30)
  })
})

describe('podium', () => {
  it('kończy grę i pozwala wrócić do tej samej piosenki', () => {
    win('Ania', 2000)
    expect(game.finish()).toBe(true)
    expect(viewForTv(game, () => true)).toMatchObject({ phase: 'podium', answer: null })
    expect(viewForPhone(game, player('Bartek'))).toMatchObject({ status: 'podium', place: 2 })
    expect(game.play()).toBe(false)
    expect(game.next()).toBe(false)
    expect(game.resume()).toBe(true)
    expect(game.state.phase).toBe('revealed')
  })

  it('zatrzymuje grającą muzykę, a powrót zachowuje punkty piosenki', () => {
    game.play()
    music(4000)
    game.finish()
    expect(game.musicOn).toBe(false)
    game.resume()
    expect(game.state.phase).toBe('paused')
    expect(game.elapsedMs).toBe(4000)
  })

  it('przetrwa restart serwera', () => {
    const file = temporaryStateFile()
    game.finish()
    saveGame(file, game.state)
    expect(new Game(loadGame(file), songs).state.phase).toBe('podium')
  })
})

describe('usuwanie gracza', () => {
  it('odpowiadającego: piosenka przechodzi w pauzę', () => {
    game.play()
    music(1000)
    game.buzz('Ania')
    expect(game.removePlayer('Ania')).toBe(true)
    expect(game.state.phase).toBe('paused')
    expect(game.state.players.map((p) => p.name)).toEqual(['Bartek'])
    expect(game.play()).toBe(true)
  })

  it('nie da się już cofnąć decyzji o usuniętym', () => {
    win('Ania', 1000)
    game.removePlayer('Ania')
    expect(game.undo()).toBe(false)
  })
})

describe('nowa gra', () => {
  it('zeruje wszystko, ale zostawia graczy', () => {
    win('Ania', 2000)
    game.next()
    game.reset(true)
    expect(game.state).toEqual({ ...newGame(), players: [person('Ania'), person('Bartek')] })
    game.start()
    expect(game).toMatchObject({ songNumber: 1, elapsedMs: 0 })
    expect(game.state.phase).toBe('ready')
  })

  it('może też usunąć graczy', () => {
    game.reset(false)
    expect(game.state).toEqual(newGame())
  })
})
