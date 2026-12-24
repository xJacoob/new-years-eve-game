import type { PublicPlayer, TvState } from '../../../shared/types.ts'

// Reżyser: z dwóch kolejnych stanów gry odgaduje, co się stało, i układa z tego scenariusz.
// Serwer nic o animacjach nie wie i na żadną nie czeka. Są tu same obliczenia, bez rysowania.

export type StageEvent =
  | { kind: 'buzz' | 'correct' | 'wrong' | 'undo'; playerId: string }
  /** Odpowiedź bez zwycięzcy. */
  | { kind: 'reveal' }
  /** Powrót do piosenki, która jest już odsłonięta. */
  | { kind: 'look' }
  | { kind: 'podium' }

export type ShotName = 'game' | 'hall' | 'player' | 'winner' | 'crowd' | 'clock' | 'podium'

/** Jeden krok scenariusza: ujęcie, treść ekranu i czas trwania. */
export type Step = {
  shot: ShotName
  screen: 'answer' | 'ranking' | 'title'
  ms: number
  /** Werble: za chwilę odsłoni się to miejsce na podium. */
  drum?: number
}

export type Cue = { id: number; event: StageEvent; at: number; steps: Step[] }

/**
 * Co robi ludzik: szaleje, obrywa rakietą, wstaje, a na koniec gry tańczy albo klaszcze.
 * `at` to chwila początku.
 */
export type Act = { kind: 'joy' | 'fall' | 'rise' | 'dance' | 'clap'; at: number }

export type Scene = { cue: Cue | null; acts: Record<string, Act> }

export const EMPTY_SCENE: Scene = { cue: null, acts: {} }

export const JOY_MS = 4200
/** Rakieta uderza po tylu milisekundach od decyzji "Źle". */
export const HIT_MS = 1150
export const RISE_MS = 2400
/** Publiczność: im więcej transparentów, tym dłuższy przejazd kamery. */
export const crowdMs = (banners: number) => 5000 + 400 * Math.max(0, banners - 4)

/** Finał: zegar wybija północ, potem cała sala się bawi. */
export const STRIKE_MS = 1500
export const PARTY_MS = 3700
const PARTY_LASTS = 2700
const DRUM_MS = 1700
const REVEAL_MS = 2000

/** Miejsca na podium, które ktoś zajął, w kolejności odsłaniania. Przy remisie część może być pusta. */
const takenPlaces = (players: PublicPlayer[]) =>
  [3, 2, 1].filter((place) => players.some((player) => player.place === place))

/** Po ilu milisekundach finału odsłania się dane miejsce. */
export function revealTimes(players: PublicPlayer[]) {
  const start = PARTY_MS + PARTY_LASTS + DRUM_MS
  return new Map(takenPlaces(players).map((place, i) => [place, start + i * (REVEAL_MS + DRUM_MS)]))
}

const finaleSteps = (players: PublicPlayer[]): Step[] => [
  { shot: 'clock', screen: 'title', ms: STRIKE_MS },
  { shot: 'clock', screen: 'title', ms: PARTY_MS - STRIKE_MS },
  { shot: 'hall', screen: 'title', ms: PARTY_LASTS },
  ...takenPlaces(players).flatMap((place): Step[] => [
    { shot: 'podium', screen: 'ranking', ms: DRUM_MS, drum: place },
    { shot: 'podium', screen: 'ranking', ms: REVEAL_MS },
  ]),
]

const byName = (state: TvState, name: string | null) =>
  state.players.find((player) => player.name === name)

export function detectEvent(prev: TvState, next: TvState): StageEvent | null {
  if (next.phase === 'podium') return prev.phase === 'podium' ? null : { kind: 'podium' }
  if (prev.songNumber !== next.songNumber || prev.phase === 'podium' || prev.phase === 'lobby') {
    return next.answer ? { kind: 'look' } : null
  }
  if (next.answer && !prev.answer) {
    const winner = byName(next, next.answer.winner)
    return winner ? { kind: 'correct', playerId: winner.id } : { kind: 'reveal' }
  }
  const locked = (state: TvState, { id }: PublicPlayer) =>
    state.players.some((player) => player.id === id && player.locked)
  const answering = byName(next, next.answering)
  if (answering && next.phase === 'answering') {
    // Blokada albo odpowiedź zniknęły, a gracz znów odpowiada: prowadzący cofnął decyzję.
    if (prev.answer || locked(prev, answering)) return { kind: 'undo', playerId: answering.id }
    if (prev.answering !== next.answering) return { kind: 'buzz', playerId: answering.id }
  }
  const hit = next.players.find((player) => player.locked && !locked(prev, player))
  return hit ? { kind: 'wrong', playerId: hit.id } : null
}

const ANSWER: Omit<Step, 'ms'> = { shot: 'game', screen: 'answer' }

export function stepsFor(event: StageEvent, players: PublicPlayer[]): Step[] {
  const banners = players.filter((player) => player.thought).length
  const crowd: Step = { shot: 'crowd', screen: 'ranking', ms: crowdMs(banners) }
  switch (event.kind) {
    case 'correct':
      return [{ shot: 'winner', screen: 'answer', ms: JOY_MS }, crowd]
    case 'reveal':
      return [crowd]
    case 'look':
      return [{ ...ANSWER, ms: 5500 }]
    case 'podium':
      return finaleSteps(players)
    default:
      return [] // tu wystarcza zwykłe ujęcie, resztę grają ludziki
  }
}

/** Zmiana piosenki, odsłonięcie albo podium. Wtedy stary scenariusz traci sens. */
const chapter = ({ songNumber, phase }: TvState) =>
  `${songNumber} ${phase === 'revealed' || phase === 'podium' || phase === 'lobby' ? phase : 'runda'}`

/** Następna scena po zmianie stanu gry. Nowe zdarzenie zawsze przerywa poprzednie. */
export function direct(scene: Scene, prev: TvState | null, next: TvState | null, now: number): Scene {
  // Pierwszy stan po otwarciu strony albo po zerwaniu połączenia: bez animacji.
  if (!prev || !next) return EMPTY_SCENE
  const event = detectEvent(prev, next)
  if (!event) {
    if (chapter(prev) === chapter(next)) return scene
    return { cue: null, acts: standUp(prev, next, now) }
  }

  if (event.kind === 'podium') {
    return { cue: { id: (scene.cue?.id ?? 0) + 1, event, at: now, steps: stepsFor(event, next.players) }, acts: {} }
  }

  const acts = { ...(prev.songNumber === next.songNumber ? scene.acts : standUp(prev, next, now)) }
  if (event.kind === 'correct') acts[event.playerId] = { kind: 'joy', at: now }
  if (event.kind === 'wrong') acts[event.playerId] = { kind: 'fall', at: now }
  if (event.kind === 'undo') {
    // Po cofniętym "Dobrze" albo zanim rakieta trafiła nie ma z czego wstawać.
    const fall = acts[event.playerId]
    if (prev.answer || (fall && now < fall.at + HIT_MS)) delete acts[event.playerId]
    else acts[event.playerId] = { kind: 'rise', at: now }
  }
  const id = (scene.cue?.id ?? 0) + 1
  return { cue: { id, event, at: now, steps: stepsFor(event, next.players) }, acts }
}

/** W nowej piosence blokady znikają, więc leżący wstają. */
function standUp(prev: TvState, next: TvState, now: number) {
  const acts: Scene['acts'] = {}
  for (const player of next.players) {
    const before = prev.players.find(({ id }) => id === player.id)
    if (before?.locked && !player.locked) acts[player.id] = { kind: 'rise', at: now }
  }
  return acts
}

/** "Pomiń animację": wszystko od razu w stanie końcowym. */
export function skipTo(scene: Scene, now: number): Scene {
  const cue = scene.cue && { ...scene.cue, id: scene.cue.id + 1, at: -Infinity }
  const acts = Object.fromEntries(
    Object.entries(scene.acts)
      .filter(([, act]) => act.kind === 'fall')
      .map(([id, act]) => [id, { ...act, at: Math.min(act.at, now - 60_000) }]),
  )
  return { cue, acts }
}

/** Krok scenariusza w danej chwili. null: scenariusz się skończył. */
export function stepAt(cue: Cue | null, now: number): Step | null {
  let end = cue?.at ?? 0
  for (const step of cue?.steps ?? []) {
    end += step.ms
    if (now < end) return step
  }
  return null
}

/** Kiedy zaczął się dany krok. */
export function startOf(cue: Cue | null, step: Step) {
  let start = cue?.at ?? 0
  for (const other of cue?.steps ?? []) {
    if (other === step) return start
    start += other.ms
  }
  return start
}

/** Chwile, w których trzeba odświeżyć obraz: końce kroków i uderzenia rakiet. */
export function changesAfter(scene: Scene, now: number): number[] {
  const times: number[] = []
  let end = scene.cue?.at ?? 0
  for (const step of scene.cue?.steps ?? []) times.push((end += step.ms))
  for (const act of Object.values(scene.acts)) if (act.kind === 'fall') times.push(act.at + HIT_MS)
  return times.filter((time) => time > now)
}
