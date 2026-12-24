import { beforeEach, describe, expect, it } from 'vitest'
import { Game, newGame, type Player } from '../server/game.ts'
import { loadGame, saveGame } from '../server/storage.ts'
import { viewForPhone, viewForTv } from '../server/views.ts'
import { temporaryStateFile } from './helpers.ts'

const videoId = 'aaaaaaaaaaa'
const song = { videoId, title: 'Tytuł', artist: 'Wykonawca', url: `https://youtu.be/${videoId}` }
const person = (name: string): Player => ({ id: name, token: `t-${name}`, name, score: 0, seat: 0, thought: '', thoughtHidden: false })

let time: number
let game: Game
let ania: Player
let bartek: Player
const score = () => [ania.score, bartek.score]

/** Muzyka gra przez podany czas. */
function music(ms: number) {
  game.report({ videoId, playing: true, position: 0 })
  time += ms
  game.report({ videoId, playing: true, position: 0 })
}

beforeEach(() => {
  time = 0
  ania = person('Ania')
  bartek = person('Bartek')
  game = new Game({ ...newGame(), players: [ania, bartek] }, [song], () => time)
  game.start()
  game.play()
})

describe('zgłoszenie', () => {
  it('działa tylko, gdy muzyka naprawdę gra', () => {
    expect(game.buzz('Ania')).toBe(false) // jeszcze się ładuje
    music(1000)
    game.pause()
    expect(game.buzz('Ania')).toBe(false)
  })

  it('zatrzymuje zegar i muzykę, a drugie zgłoszenie przepada', () => {
    music(6000)
    expect(game.buzz('Ania')).toBe(true)
    expect(game.buzz('Bartek')).toBe(false)
    time += 30_000
    expect(game.elapsedMs).toBe(6000)
    expect(game.musicOn).toBe(false)
    expect(game.answering).toBe(ania)
    expect(game.play()).toBe(false) // muzyki nie da się puścić w trakcie odpowiedzi
    expect(viewForPhone(game, ania)).toMatchObject({ status: 'answering', points: 760 })
    expect(viewForPhone(game, bartek)).toMatchObject({ status: 'other', answering: 'Ania', points: null })
  })

  it('nieznany gracz nie może odpowiadać', () => {
    music(1000)
    expect(game.buzz('ktoś')).toBe(false)
  })
})

describe('ocena', () => {
  beforeEach(() => {
    music(6000)
    game.buzz('Ania')
  })

  it('Dobrze: punkty, odsłonięcie, muzyka gra dalej bez spadku punktów', () => {
    expect(game.correct()).toBe(true)
    expect(score()).toEqual([760, 0])
    expect(game.musicOn).toBe(true)
    music(5000)
    expect(game.elapsedMs).toBe(6000)
    expect(viewForTv(game, () => true).answer).toMatchObject({ title: 'Tytuł', winner: 'Ania', points: 760 })
    expect(viewForPhone(game, ania)).toMatchObject({ status: 'won', points: 760, place: 1 })
    expect(viewForPhone(game, bartek)).toMatchObject({ status: 'revealed', place: 2 })
    expect(game.correct()).toBe(false) // podwójne kliknięcie nie daje punktów drugi raz
    expect(score()).toEqual([760, 0])
    expect(game.buzz('Bartek')).toBe(false)
  })

  it('Źle: blokada bez utraty punktów, muzyka gra dalej, reszta może się zgłaszać', () => {
    expect(game.wrong()).toBe(true)
    expect(score()).toEqual([0, 0])
    expect(game.musicOn).toBe(true)
    expect(viewForPhone(game, ania).status).toBe('locked')
    music(1000)
    expect(game.buzz('Ania')).toBe(false)
    expect(game.buzz('Bartek')).toBe(true)
    game.correct()
    expect(score()).toEqual([0, 720])
  })

  it('w trakcie odpowiedzi trzeba najpierw ocenić, dopiero potem odsłonić', () => {
    expect(game.reveal()).toBe(false)
  })
})

describe('Pokaż odpowiedź', () => {
  it('nikt nie dostaje punktów', () => {
    music(3000)
    expect(game.reveal()).toBe(true)
    expect(score()).toEqual([0, 0])
    expect(viewForTv(game, () => true).answer).toMatchObject({ winner: null, points: 0 })
    expect(game.musicOn).toBe(true)
    game.pause()
    expect(game.musicOn).toBe(false)
    game.play()
    expect(game.musicOn).toBe(true)
  })

  it('na pauzie zostawia ciszę, a przed startem nie działa', () => {
    const fresh = new Game(newGame(), [song], () => time)
    fresh.start()
    expect(fresh.reveal()).toBe(false)
    game.pause()
    game.reveal()
    expect(game.musicOn).toBe(false)
  })
})

describe('Cofnij ostatnią decyzję', () => {
  beforeEach(() => {
    music(6000)
    game.buzz('Ania')
  })
  const backToAnia = () => {
    expect(game.state.phase).toBe('answering')
    expect(game.answering).toBe(ania)
    expect(game.elapsedMs).toBe(6000)
    expect(game.musicOn).toBe(false)
  }

  it('po Dobrze zabiera punkty i ukrywa odpowiedź', () => {
    game.correct()
    expect(game.undo()).toBe(true)
    backToAnia()
    expect(score()).toEqual([0, 0])
    expect(viewForTv(game, () => true).answer).toBeNull()
    game.wrong() // można od razu ocenić inaczej
    expect(game.round?.lockedIds).toEqual(['Ania'])
  })

  it('po Źle zdejmuje blokadę i przywraca punkty sprzed decyzji', () => {
    game.wrong()
    music(4000)
    expect(game.undo()).toBe(true)
    backToAnia()
    expect(game.round?.lockedIds).toEqual([])
    game.correct()
    expect(score()).toEqual([760, 0])
  })

  it('unieważnia zgłoszenie złożone po pomyłce', () => {
    game.wrong()
    music(1000)
    game.buzz('Bartek')
    game.undo()
    backToAnia()
    expect(viewForPhone(game, bartek).status).toBe('other')
  })

  it('zachowuje ręczną korektę zrobioną po decyzji', () => {
    game.correct()
    ania.score += 50
    game.undo()
    expect(ania.score).toBe(50)
  })

  it('działa raz i nie działa po Pokaż odpowiedź', () => {
    game.wrong()
    game.undo()
    expect(game.undo()).toBe(false)
    game.wrong()
    music(1000)
    game.reveal()
    expect(game.undo()).toBe(false)
  })

  it('cofa tylko ostatnią z dwóch decyzji', () => {
    game.wrong()
    music(1000)
    game.buzz('Bartek')
    game.wrong()
    game.undo()
    expect(game.answering).toBe(bartek)
    expect(game.round?.lockedIds).toEqual(['Ania'])
  })

  it('przetrwa restart serwera, tak jak trwająca odpowiedź', () => {
    const file = temporaryStateFile()
    saveGame(file, game.state)
    let after = new Game(loadGame(file), [song], () => time)
    expect(after.answering?.name).toBe('Ania')
    after.correct()
    saveGame(file, after.state)
    after = new Game(loadGame(file), [song], () => time)
    expect(after.musicOn).toBe(false)
    expect(after.undo()).toBe(true)
    expect(after.state.players[0]?.score).toBe(0)
  })
})

it('remis daje to samo miejsce, a następne jest pomijane', () => {
  const celina = person('Celina')
  game.state.players.push(celina)
  ania.score = bartek.score = 500
  expect([ania, bartek, celina].map((p) => viewForPhone(game, p).place)).toEqual([1, 1, 3])
})
