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
