import { describe, expect, it } from 'vitest'
import type { TvState } from '../shared/types.ts'
import {
  detectEvent,
  direct,
  EMPTY_SCENE,
  HIT_MS,
  JOY_MS,
  PARTY_MS,
  revealTimes,
  RISE_MS,
  skipTo,
  startOf,
  stepAt,
} from '../client/src/stage/director.ts'
import { lookOf } from '../client/src/stage/looks.ts'
import { podiumPlan } from '../client/src/stage/layout.ts'
import { actPose, standing } from '../client/src/stage/poses.ts'

const ACCESSORIES = Array.from({ length: 9 }, (_, seat) => lookOf(seat).accessory)
const NAMES = ['Ala', 'Bob', 'Cyryl']
function tv(part: Partial<TvState> & { locked?: string[] } = {}): TvState {
  const { locked = [], ...rest } = part
  return {
    phase: 'playing',
    songNumber: 3,
    songCount: 10,
    points: 800,
    seconds: 5,
    running: true,
    musicOn: true,
    answering: null,
    answer: null,
    quality: 'auto',
    sound: true,
    players: NAMES.map((name, seat) => ({
      id: name.toLowerCase(),
      name,
      seat,
      score: 0,
      place: 1,
      connected: true,
      locked: locked.includes(name),
      thought: null,
    })),
    ...rest,
  }
}
const answering = (name: string, locked: string[] = []) => tv({ phase: 'answering', answering: name, locked })
const revealed = (winner: string | null, part: Partial<TvState> = {}) =>
  tv({
    phase: 'revealed',
    answer: { title: 'T', artist: 'A', cover: '', winner, points: winner ? 800 : 0 },
    ...part,
  })

describe('rozpoznawanie zdarzeń', () => {
  it('odróżnia zgłoszenie, dobrze, źle i brak zwycięzcy', () => {
    expect(detectEvent(tv(), answering('Ala'))).toEqual({ kind: 'buzz', playerId: 'ala' })
    expect(detectEvent(answering('Ala'), revealed('Ala'))).toEqual({ kind: 'correct', playerId: 'ala' })
    expect(detectEvent(answering('Ala'), tv({ locked: ['Ala'] }))).toEqual({ kind: 'wrong', playerId: 'ala' })
    expect(detectEvent(tv(), revealed(null))).toEqual({ kind: 'reveal' })
  })

  it('rozpoznaje cofnięcie, także gdy w tym czasie odpowiadał już ktoś inny', () => {
    expect(detectEvent(revealed('Ala'), answering('Ala'))).toEqual({ kind: 'undo', playerId: 'ala' })
    expect(detectEvent(tv({ locked: ['Ala'] }), answering('Ala'))).toEqual({ kind: 'undo', playerId: 'ala' })
    expect(detectEvent(answering('Bob', ['Ala']), answering('Ala'))).toEqual({ kind: 'undo', playerId: 'ala' })
  })

  it('kolejna osoba po czyjejś pomyłce to zwykłe zgłoszenie', () => {
    expect(detectEvent(tv({ locked: ['Ala'] }), answering('Bob', ['Ala']))).toEqual({
      kind: 'buzz',
      playerId: 'bob',
    })
  })

  it('zmiana punktów, zegara albo listy graczy niczego nie uruchamia', () => {
    expect(detectEvent(tv(), tv({ points: 760, seconds: 6 }))).toBeNull()
    expect(detectEvent(tv(), { ...tv(), players: tv().players.slice(1) })).toBeNull()
    expect(detectEvent(revealed('Ala'), revealed('Ala', { musicOn: false }))).toBeNull()
  })

  it('powrót do odsłoniętej piosenki nie wywołuje drugi raz radości', () => {
    expect(detectEvent(tv({ songNumber: 4 }), revealed('Ala'))).toEqual({ kind: 'look' })
    expect(detectEvent(revealed('Ala'), tv({ songNumber: 4, phase: 'ready' }))).toBeNull()
  })
})

describe('scenariusz', () => {
  it('pierwszy stan i powrót połączenia nie mają animacji', () => {
    expect(direct(EMPTY_SCENE, null, revealed('Ala'), 0)).toEqual(EMPTY_SCENE)
  })

  it('dobrze: najpierw zwycięzca, na końcu zwykłe ujęcie z rankingiem', () => {
    const { cue, acts } = direct(EMPTY_SCENE, answering('Ala'), revealed('Ala'), 1000)
    expect(acts.ala?.kind).toBe('joy')
    expect(stepAt(cue, 1000)?.shot).toBe('winner')
    expect(stepAt(cue, 1000 + JOY_MS + 1)?.shot).not.toBe('winner')
    expect(stepAt(cue, 1000 + 60_000)).toBeNull()
  })

  it('po radości, a bez zwycięzcy od razu, kamera pokazuje publiczność i wraca na ranking', () => {
    const joy = direct(EMPTY_SCENE, answering('Ala'), revealed('Ala'), 0).cue
    expect(joy?.steps.map(({ shot }) => shot)).toEqual(['winner', 'crowd'])
    const nobody = direct(EMPTY_SCENE, tv(), revealed(null), 0).cue
    expect(nobody?.steps.map(({ shot }) => shot)).toEqual(['crowd'])
    expect(startOf(joy, joy!.steps[1]!)).toBe(JOY_MS)
  })

  it('nowe zdarzenie przerywa poprzednie, ale leżący leży dalej', () => {
    const fallen = direct(EMPTY_SCENE, answering('Ala'), tv({ locked: ['Ala'] }), 0)
    const next = direct(fallen, tv({ locked: ['Ala'] }), answering('Bob', ['Ala']), 300)
    expect(next.cue?.event.kind).toBe('buzz')
    expect(next.cue?.id).not.toBe(fallen.cue?.id)
    expect(next.acts.ala).toEqual({ kind: 'fall', at: 0 })
  })

  it('cofnięcie podnosi gracza, a nowa piosenka podnosi wszystkich', () => {
    const fallen = direct(EMPTY_SCENE, answering('Ala'), tv({ locked: ['Ala'] }), 0)
    expect(direct(fallen, tv({ locked: ['Ala'] }), answering('Ala'), HIT_MS + 1).acts.ala?.kind).toBe('rise')
    // Cofnięte, zanim rakieta doleciała: gracz po prostu stoi.
    expect(direct(fallen, tv({ locked: ['Ala'] }), answering('Ala'), 500).acts).toEqual({})
    const next = direct(fallen, tv({ locked: ['Ala'] }), tv({ songNumber: 4, phase: 'ready' }), 500)
    expect(next).toEqual({ cue: null, acts: { ala: { kind: 'rise', at: 500 } } })
  })

  it('pominięcie od razu pokazuje koniec', () => {
    const joy = skipTo(direct(EMPTY_SCENE, answering('Ala'), revealed('Ala'), 0), 100)
    expect(stepAt(joy.cue, 100)).toBeNull()
    expect(joy.acts).toEqual({})
    const fallen = skipTo(direct(EMPTY_SCENE, answering('Ala'), tv({ locked: ['Ala'] }), 0), 100)
    expect(100 - fallen.acts.ala!.at).toBeGreaterThan(HIT_MS)
  })
})

describe('finał', () => {
  const ranked = (...places: number[]) =>
    places.map((place, seat) => ({ ...tv().players[0]!, id: String(seat), name: `G${seat}`, seat, place }))

  it('odsłania miejsca od trzeciego do pierwszego, po północy i balonach', () => {
    const times = revealTimes(ranked(1, 2, 3, 4, 5))
    expect([...times.keys()]).toEqual([3, 2, 1])
    expect(times.get(3)).toBeGreaterThan(PARTY_MS)
    expect(times.get(1)! > times.get(2)! && times.get(2)! > times.get(3)!).toBe(true)
  })

  it('przy remisie pomija puste miejsca, a pierwsze jest zawsze ostatnie', () => {
    expect([...revealTimes(ranked(1, 1, 3)).keys()]).toEqual([3, 1])
    expect([...revealTimes(ranked(1, 2, 2)).keys()]).toEqual([2, 1])
    expect([...revealTimes(ranked(1, 1, 1, 1)).keys()]).toEqual([1])
    expect(revealTimes([]).size).toBe(0)
  })

  it('kroki kamery zgadzają się z chwilami odsłonięcia', () => {
    const players = ranked(1, 1, 3, 4)
    const { cue } = direct(EMPTY_SCENE, revealed('Ala'), tv({ phase: 'podium', players }), 0)
    for (const [place, at] of revealTimes(players)) {
      expect(stepAt(cue, at - 1)?.drum).toBe(place)
      expect(stepAt(cue, at + 1)?.drum).toBeUndefined()
    }
  })

  it('na podium mieszczą się wszyscy, także gdy cała dziewiątka ma remis', () => {
    for (const places of [[1, 2, 3], [1], [1, 1, 3], [1, 2, 2, 2, 2], Array(9).fill(1)] as number[][]) {
      const plan = podiumPlan(places)
      expect(plan.flatMap((block) => block.spots)).toHaveLength(places.length)
      // Kadr pokazuje ok. 7 m w bok, a stopnie nie mogą się z niego wysunąć.
      expect(plan[2]!.x + plan[2]!.width / 2).toBeLessThan(4.9)
      expect(plan[0]!.x - plan[0]!.width / 2).toBeGreaterThan(-4.9)
    }
  })
})

describe('pozy', () => {
  it('każda postać cieszy się inaczej', () => {
    const poses = ACCESSORIES.map((kind) =>
      JSON.stringify(actPose({ kind: 'joy', at: 0 }, 1700, kind, standing())),
    )
    expect(new Set(poses).size).toBe(ACCESSORIES.length)
  })

  it('animacje zaczynają się i kończą na zwykłej pozie, więc nic nie przeskakuje', () => {
    for (const kind of ACCESSORIES) {
      for (const ms of [0, JOY_MS - 1]) {
        const pose = actPose({ kind: 'joy', at: 0 }, ms, kind, standing())!
        expect(Math.hypot(...pose.move), `${kind} ${ms}`).toBeLessThan(0.1)
        expect(Math.hypot(...pose.spin), `${kind} ${ms}`).toBeLessThan(0.1)
      }
    }
    const up = actPose({ kind: 'rise', at: 0 }, RISE_MS - 1, 'mucha', standing())!
    expect(Math.hypot(...up.move)).toBeLessThan(0.1)
    expect(actPose({ kind: 'rise', at: 0 }, RISE_MS, 'mucha', standing())).toBeNull()
  })
})
