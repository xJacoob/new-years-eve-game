// Typy wspólne dla serwera i ekranów. Same opisy kształtu danych i limity, żadnych danych.

/** Jedna piosenka z pliku songs.ts. Tylko serwer i panel prowadzącego mogą ją zobaczyć. */
export type Song = {
  url: string
  title: string
  artist: string
  /** Sekunda, od której piosenka ma zacząć grać. */
  startAt?: number
}

/** Piosenka na liście do sprawdzenia linków. Trafia tylko do panelu. */
export type SongToCheck = Song & { number: number; videoId: string }

/** Dane do dołączenia pokazywane na telewizorze. */
export type JoinInfo = {
  url: string
  /** Kod QR jako obrazek data:image/png. */
  qr: string
}

/**
 * lobby: poczekalnia, ready: piosenka czeka na start,
 * playing: prowadzący puścił muzykę, paused: prowadzący ją zatrzymał,
 * answering: ktoś się zgłosił i odpowiada, revealed: odpowiedź odsłonięta,
 * podium: koniec gry.
 */
export type Phase =
  | 'lobby'
  | 'ready'
  | 'playing'
  | 'paused'
  | 'answering'
  | 'revealed'
  | 'podium'

/** Meldunek panelu o tym, co robi odtwarzacz. */
export type PlayerReport = {
  videoId: string
  /** true tylko wtedy, gdy muzyka naprawdę gra: nie ładuje się i nie stoi. */
  playing: boolean
  position: number
}

/** Stan rundy bezpieczny dla każdego ekranu. Nie ma tu nic o piosence poza numerem. */
export type PublicRound = {
  phase: Phase
  songNumber: number
  songCount: number
  points: number
  seconds: number
  /** Czy zegar właśnie chodzi. Tylko wtedy można się zgłosić. */
  running: boolean
  /** Imię gracza, który teraz odpowiada. */
  answering: string | null
  /** Odpowiedź. Serwer wypełnia to pole dopiero po odsłonięciu. */
  answer: Answer | null
}

export type Answer = {
  title: string
  artist: string
  cover: string
  /** Kto zgadł. null: nikt. */
  winner: string | null
  points: number
}

/** Jakość obrazu na telewizorze. auto: wysoka, a gdy Mac nie nadąża, niska. */
export type TvQuality = 'auto' | 'high' | 'low'

export type TvState = PublicRound & {
  players: PublicPlayer[]
  /** Czy odtwarzacz ma teraz grać. Po odsłonięciu muzyka gra dalej, choć punkty stoją. */
  musicOn: boolean
  quality: TvQuality
  /** Czy telewizor gra efekty dźwiękowe. */
  sound: boolean
}

export type HostState = Omit<TvState, 'players'> & {
  players: HostPlayer[]
  problems: string[]
  song: { videoId: string; title: string; artist: string; position: number } | null
  /** Decyzja, którą można cofnąć. */
  undo: { kind: 'correct' | 'wrong'; name: string } | null
}

/** Gracz w wersji, którą mogą zobaczyć wszyscy. */
export type PublicPlayer = {
  id: string
  name: string
  score: number
  /** Stały numer pulpitu. Od niego zależy kolor i wygląd ludzika. */
  seat: number
  /** Miejsce w rankingu. Przy remisie takie samo. */
  place: number
  connected: boolean
  /** Zablokowany do końca tej piosenki. */
  locked: boolean
  /** Zdanie gracza na transparent. null: nic nie napisał albo prowadzący to ukrył. */
  thought: string | null
}

/** Gracz w panelu. Tylko tu widać ukryte zdanie, żeby dało się je przywrócić. */
export type HostPlayer = PublicPlayer & { hiddenThought: string | null }

/**
 * Co telefon ma pokazać:
 * wait: czekaj na muzykę, buzz: można się zgłosić, answering: odpowiadasz,
 * other: odpowiada ktoś inny, locked: zablokowany w tej piosence,
 * won: zgadłeś, revealed: koniec piosenki, podium: koniec gry.
 */
export type PhoneStatus =
  | 'wait'
  | 'buzz'
  | 'answering'
  | 'other'
  | 'locked'
  | 'won'
  | 'revealed'
  | 'podium'

export type PhoneState = {
  name: string
  /** Numer pulpitu, od którego zależy kolor gracza. */
  seat: number
  score: number
  place: number
  songNumber: number
  status: PhoneStatus
  /** O ile gra albo ile zdobył ten gracz. */
  points: number | null
  /** Kto odpowiada, gdy status to `other`. */
  answering: string | null
  /** Zdanie tego gracza na transparent, także ukryte przez prowadzącego. */
  thought: string
  thoughtHidden: boolean
}

/** Najdłuższe zdanie na transparencie. */
export const MAX_THOUGHT_LENGTH = 40

export type JoinReply = { ok: true; token: string } | { ok: false; error: string }

/** Serwer → telefon. null, gdy serwer nie zna tego telefonu. */
export type PhoneEvents = {
  state: (state: PhoneState | null) => void
}

/** Telefon → serwer. */
export type PhoneRequests = {
  join: (name: string, reply: (result: JoinReply) => void) => void
  /** Numer piosenki, którą gracz miał na ekranie. Spóźnione zgłoszenie z poprzedniej przepada. */
  buzz: (songNumber: number) => void
  /** Nowe zdanie na transparent. Puste zdejmuje transparent. */
  setThought: (text: string) => void
}

/** Serwer → telewizor. */
export type TvEvents = {
  join: (info: JoinInfo) => void
  state: (state: TvState) => void
  skipAnimation: () => void
}

/** Serwer → panel prowadzącego. */
export type HostEvents = {
  state: (state: HostState) => void
  /** Panel otwarto w innym oknie, więc to przestaje sterować grą. */
  replaced: () => void
}

/** Panel prowadzącego → serwer. */
export type HostRequests = {
  start: () => void
  play: () => void
  pause: () => void
  report: (report: PlayerReport) => void
  /** Ręczny wybór odpowiadającego. Działa jak zgłoszenie z telefonu. */
  pick: (playerId: string) => void
  correct: () => void
  wrong: () => void
  reveal: () => void
  undo: () => void
  next: () => void
  previous: () => void
  /** Koniec gry i podium. `resume` wraca z podium do piosenek. */
  finish: () => void
  resume: () => void
  /** Ręczna korekta: dodaje punkty, a z minusem odejmuje. */
  adjust: (playerId: string, points: number) => void
  removePlayer: (playerId: string) => void
  /** Ukrywa zdanie gracza albo pokazuje je z powrotem. */
  hideThought: (playerId: string, hidden: boolean) => void
  newGame: (keepPlayers: boolean) => void
  setTvQuality: (quality: TvQuality) => void
  setTvSound: (on: boolean) => void
  /** Telewizor od razu przechodzi do końca trwającej animacji. */
  skipAnimation: () => void
  getSongs: (reply: (songs: SongToCheck[]) => void) => void
}
