import { writeFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { clockProgress, screenContent } from '../client/src/stage/content.ts'
import { deskPlace } from '../client/src/stage/layout.ts'
import { Game, newGame } from '../server/game.ts'
import { loadGame, saveGame } from '../server/storage.ts'
import { viewForTv } from '../server/views.ts'
import type { TvState } from '../shared/types.ts'
import { temporaryStateFile } from './helpers.ts'

const songs = ['a', 'b'].map((letter) => {
  const videoId = letter.repeat(11)
  return { videoId, title: `Sekret ${letter}`, artist: 'Tajniak', url: `https://youtu.be/${videoId}` }
})

/** Gra w chwili, gdy Ania odpowiada po 6 sekundach. */
function answeringGame() {
  let time = 0
  const players = [
    { id: 'a', token: 't', name: 'Ania', score: 0, seat: 0, thought: '', thoughtHidden: false },
    { id: 'b', token: 'u', name: 'Bartek', score: 40, seat: 1, thought: '', thoughtHidden: false },
  ]
  const game = new Game({ ...newGame(), players }, songs, () => time)
  const report = { videoId: songs[0]!.videoId, playing: true, position: 1 }
  game.start()
  game.play()
  game.report(report)
  time = 6000
  game.buzz('a')
  return game
}
const view = (game: Game): TvState => viewForTv(game, () => true)

describe('duży ekran sceny', () => {
  it('przed odsłonięciem nie zna tytułu, a po nim pokazuje odpowiedź i ranking', () => {
    const game = answeringGame()
    const before = screenContent(view(game), false)
    expect(before).toMatchObject({ kind: 'round', answering: 'Ania', points: 760, songNumber: 1 })
    expect(JSON.stringify([view(game), before])).not.toMatch(/Sekret|Tajniak|aaaaaaaaaaa/)

    game.correct()
    expect(screenContent(view(game), false)).toMatchObject({
      kind: 'answer',
      answer: { title: 'Sekret a', winner: 'Ania', points: 760 },
    })
    expect(screenContent(view(game), true)).toMatchObject({
      kind: 'ranking',
      players: [{ name: 'Ania' }, { name: 'Bartek' }],
    })
  })

  it('zegar idzie od 23:00 do północy', () => {
    const game = answeringGame()
    expect(clockProgress(null)).toBe(0)
    expect(clockProgress(view(game))).toBe(0)
    game.correct()
    expect(clockProgress(view(game))).toBeCloseTo(0.5, 1)
    game.finish()
    expect(clockProgress(view(game))).toBe(1)
  })
})

it('pulpity mieszczą się na scenie i nie nachodzą na siebie, także przy 12 graczach', () => {
  for (let count = 1; count <= 12; count++) {
    const desks = Array.from({ length: count }, (_, i) => deskPlace(i, count))
    desks.forEach(({ position: [x, , z], scale }, i) => {
      expect(Math.hypot(x, z)).toBeLessThan(7.4)
      const next = desks[i + 1]
      if (next) expect(Math.hypot(next.position[0] - x, next.position[2] - z)).toBeGreaterThan(1.2 * scale)
    })
  }
})

describe('zapis gry', () => {
  it('stary zapis bez miejsc i jakości wczytuje się z graczami i punktami', () => {
    const file = temporaryStateFile()
    const old = { ...newGame(), tvQuality: undefined, players: ['Ania', 'Bartek'].map((name, i) => ({ id: name, token: name, name, score: 100 * i })) }
    writeFileSync(file, JSON.stringify(old))
    const state = loadGame(file)
    expect(state.players).toMatchObject([
      { name: 'Ania', score: 0, seat: 0 },
      { name: 'Bartek', score: 100, seat: 1 },
    ])
    expect(state.tvQuality).toBe('auto')
  })

  it('jakość obrazu przetrwa zapis i nową grę, a błędna wartość nie przejdzie', () => {
    const file = temporaryStateFile()
    const game = answeringGame()
    expect(game.setTvQuality('low')).toBe(true)
    expect(game.setTvQuality('bzdura' as never)).toBe(false)
    game.reset(false)
    saveGame(file, game.state)
    expect(loadGame(file).tvQuality).toBe('low')
  })
})
