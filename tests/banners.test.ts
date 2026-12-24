import { describe, expect, it } from 'vitest'
import { crowdMs } from '../client/src/stage/director.ts'
import { bannerPlace, CROWD_EYE } from '../client/src/stage/layout.ts'
import { crowdShot } from '../client/src/stage/shots.ts'
import { wrap } from '../client/src/stage/wrap.ts'

/** Granice transparentu w kątach widzianych z miejsca kamery. */
function edges(index: number, count: number) {
  const { angle, position, scale, row } = bannerPlace(index, count)
  const distance = Math.hypot(position[0], position[2] - CROWD_EYE[2])
  const half = Math.atan((3.1 * scale) / 2 / distance)
  return { row, from: angle - half, to: angle + half }
}

describe('transparenty', () => {
  it('nie zasłaniają się przy żadnej liczbie graczy', () => {
    for (let count = 1; count <= 12; count++) {
      const all = Array.from({ length: count }, (_, i) => edges(i, count))
      for (const a of all) {
        for (const b of all) {
          if (a === b || a.row !== b.row) continue
          expect(a.to <= b.from || b.to <= a.from, `${count} graczy`).toBe(true)
        }
      }
    }
  })

  it('kamera w trakcie przejazdu pokazuje każdy w całości', () => {
    const halfView = Math.atan(Math.tan((38 / 2) * (Math.PI / 180)) * (16 / 9))
    for (let count = 1; count <= 9; count++) {
      const { at, from, glide } = crowdShot(count, 0, crowdMs(count))
      const turn = (a: number[], b: number[]) => Math.atan2(a[0]! - b[0]!, a[2]! - b[2]!)
      const [left, right] = [turn(at, from), turn(glide!.at, glide!.from)]
      for (let i = 0; i < count; i++) {
        const banner = edges(i, count)
        expect(banner.to, `${i} z ${count}`).toBeLessThan(left + halfView)
        expect(banner.from, `${i} z ${count}`).toBeGreaterThan(right - halfView)
      }
    }
  })
})

describe('łamanie zdań', () => {
  const letters = (text: string) => Array.from(text).length

  it('zachowuje wszystkie słowa i nie przekracza szerokości', () => {
    const lines = wrap('Kto nie skacze, ten nie śpiewa', 14, letters)
    expect(lines).toEqual(['Kto nie', 'skacze, ten', 'nie śpiewa'])
  })

  it('dzieli bardzo długie słowo', () => {
    const lines = wrap('W'.repeat(40), 14, letters)
    expect(lines.join('')).toBe('W'.repeat(40))
    expect(Math.max(...lines.map(letters))).toBeLessThanOrEqual(14)
  })
})
