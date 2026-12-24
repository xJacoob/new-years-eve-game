import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { findByToken, joinByName, newGame, type JoinResult } from '../server/game.ts'
import { loadGame, saveGame } from '../server/storage.ts'
import { temporaryStateFile } from './helpers.ts'

const online = () => true
const offline = () => false
const player = (result: JoinResult) => {
  if (!result.ok) throw new Error(result.error)
  return result.player
}

describe('dołączanie po imieniu', () => {
  it('tworzy gracza z 0 punktów i sprząta spacje', () => {
    expect(player(joinByName(newGame(), '  Jan   Maria ', offline))).toMatchObject({ name: 'Jan Maria', score: 0 })
  })

  it.each(['', '   ', '\n\t', 'x'.repeat(21), undefined, 5, {}])('odrzuca %j', (name) => {
    const state = newGame()
    expect(joinByName(state, name, offline).ok).toBe(false)
    expect(state.players).toHaveLength(0)
  })

  it('nie wpuszcza na imię gracza, który jest w grze, bez względu na wielkość liter', () => {
    const state = newGame()
    joinByName(state, 'Łucja', offline)
    expect(joinByName(state, 'łUCJA', online).ok).toBe(false)
    expect(state.players).toHaveLength(1)
  })

  it('oddaje miejsce i punkty rozłączonego gracza, a stary klucz przestaje działać', () => {
    const state = newGame()
    const first = player(joinByName(state, 'Ania', offline))
    const oldToken = first.token
    first.score = 760
    const back = player(joinByName(state, 'ania', offline))
    expect(back).toMatchObject({ id: first.id, name: 'Ania', score: 760 })
    expect(findByToken(state, oldToken)).toBeUndefined()
    expect(findByToken(state, back.token)).toBe(back)
  })
})

describe('zapis gry', () => {
  it('odtwarza to, co zapisał', () => {
    const file = temporaryStateFile()
    const state = newGame()
    player(joinByName(state, 'Ania', offline)).score = 920
    saveGame(file, state)
    expect(loadGame(file)).toEqual(state)
  })

  it('bez pliku zaczyna nową grę', () => expect(loadGame(temporaryStateFile())).toEqual(newGame()))

  it.each(['{"version":1,"play', '{}', 'null', '{"version":1,"players":[{}]}'])(
    'odkłada uszkodzony plik na bok: %s',
    (content) => {
      vi.spyOn(console, 'error').mockImplementation(() => {})
      const file = temporaryStateFile()
      writeFileSync(file, content)
      expect(loadGame(file)).toEqual(newGame())
      const folder = path.dirname(file)
      const [backup] = readdirSync(folder)
      expect(readFileSync(path.join(folder, backup!), 'utf8')).toBe(content)
    },
  )
})
