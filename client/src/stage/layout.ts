// Ustawienie graczy: łagodny łuk, który wypełnia całą szerokość obrazu.

const RADIUS = 9.5
/** Środek łuku leży przed sceną, dlatego pulpity same zwracają się do kamery. */
const CENTER_Z = 4.2
/** Odstęp między pulpitami przy najwyżej 9 graczach. */
const PITCH = 1.6
const SCALE = 1.3
const FULL_ROW = 8 * PITCH

/** Miejsce gracza numer `index` (od lewej) spośród `count`. Powyżej 9 osób rząd się zagęszcza. */
export function deskPlace(index: number, count: number) {
  const pitch = Math.min(PITCH, FULL_ROW / Math.max(1, count - 1))
  const angle = ((index - (count - 1) / 2) * pitch) / RADIUS
  return {
    position: [Math.sin(angle) * RADIUS, 0, CENTER_Z - Math.cos(angle) * RADIUS] as [number, number, number],
    turn: -angle,
    scale: (SCALE * pitch) / PITCH,
  }
}

/** Trybuny: łuk naprzeciw sceny. Stopień 0 jest najniżej i najbliżej. */
export const STAND = {
  tiers: 7,
  rise: 0.95,
  /** Połowa kąta, jaki zajmują. 0 to środek widowni. */
  angle: 1.75,
  radius: (tier: number) => 10.4 + tier * 1.25,
  top: (tier: number) => -0.62 + (tier + 1) * 0.95,
}

/** Miejsce, z którego kamera ogląda publiczność. */
export const CROWD_EYE: [number, number, number] = [0, 4, 0.6]

/**
 * Transparent numer `index` spośród `count`. Do trzech stoją w jednym rzędzie, a więcej w dwóch,
 * jeden nad drugim, żeby żaden nie zasłaniał innego. Wszystkie są zwrócone do kamery.
 */
export function bannerPlace(index: number, count: number) {
  const front = count <= 3 ? count : Math.ceil(count / 2)
  const upper = index % 2 === 1 && count > 3
  // Kolejność pulpitów: na przemian dół i góra, więc sąsiedzi ze sceny są obok siebie.
  const column = count > 3 ? Math.floor(index / 2) : index
  const inRow = upper ? count - front : front
  const distance = upper ? 13.2 : 9.6
  const angle = -(column - (inRow - 1) / 2) * 0.345
  return {
    // Z perspektywy kamery, która patrzy na widownię, lewa strona to dodatnie x.
    position: [Math.sin(angle) * distance, upper ? 6 : 2.95, CROWD_EYE[2] + Math.cos(angle) * distance] as [number, number, number],
    turn: angle + Math.PI,
    scale: distance / 9.6,
    angle,
    row: upper ? 1 : 0,
  }
}

/** Stopnie podium od lewej. Numer to miejsce. */
export const BLOCKS = [
  { place: 2, height: 2.35 },
  { place: 1, height: 2.85 },
  { place: 3, height: 1.9 },
]
export const PODIUM = { z: -2.4, depth: 1.9 }

/** Szerokości stopni i miejsca na nich. Przy remisie stopień się poszerza, a całość dalej się mieści. */
export function podiumPlan(places: number[]) {
  // Gdy wszyscy są na podium, po bokach nikt nie stoi i zostaje więcej miejsca.
  const room = places.every((place) => place <= 3) ? 9.6 : 6.9
  const crowded = places.length > 5
  const widths = BLOCKS.map(({ place }) => {
    const count = places.filter((other) => other === place).length
    return Math.max(crowded && count === 0 ? 1.3 : 2.3, count * 1.2)
  })
  const fit = Math.min(1, room / widths.reduce((sum, width) => sum + width))
  let left = (-widths.reduce((sum, width) => sum + width) * fit) / 2
  return BLOCKS.map((block, i) => {
    const width = widths[i]! * fit
    const count = places.filter((place) => place === block.place).length
    const slot = width / Math.max(1, count)
    const x = left + width / 2
    left += width
    return {
      ...block,
      x,
      width,
      /** Środki miejsc dla kolejnych osób na tym stopniu. */
      spots: Array.from({ length: count }, (_, k) => x + (k - (count - 1) / 2) * slot),
      dude: Math.min(1.1, slot * 0.92),
      board: Math.min(1.65, slot / 1.27),
    }
  })
}

/** Reszta graczy klaszcze po obu stronach podium, za swoimi pulpitami. */
export function sidePlace(index: number, count: number) {
  const side = index % 2 ? 1 : -1
  const step = Math.floor(index / 2)
  const perSide = Math.ceil(count / 2)
  const pitch = Math.min(1.08, 2.16 / Math.max(1, perSide - 1))
  const along = perSide === 1 ? 0.6 : step * pitch
  return {
    position: [side * (4.5 + along), 0, -2.7 + along * 0.55] as [number, number, number],
    turn: -side * 0.35,
    scale: 0.86 * (pitch / 1.08),
  }
}
