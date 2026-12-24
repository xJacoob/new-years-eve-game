// Typy wspólne dla serwera i ekranów. Same opisy kształtu danych, żadnych danych.

/** Jedna piosenka z pliku songs.ts. Tylko serwer i panel prowadzącego mogą ją zobaczyć. */
export type Song = {
  url: string
  title: string
  artist: string
  /** Sekunda, od której piosenka ma zacząć grać. */
  startAt?: number
}

/** Dane do dołączenia pokazywane na telewizorze. */
export type JoinInfo = {
  url: string
  /** Kod QR jako obrazek data:image/png. */
  qr: string
}

/**
 * lobby: poczekalnia, ready: piosenka czeka na start,
 * playing: prowadzący puścił muzykę, paused: prowadzący ją zatrzymał.
 */
export type Phase = 'lobby' | 'ready' | 'playing' | 'paused'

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
  /** Czy zegar właśnie chodzi. */
  running: boolean
}

export type TvState = PublicRound & { players: PublicPlayer[] }

export type HostState = TvState & {
  problems: string[]
  song: { videoId: string; title: string; artist: string; position: number } | null
}

/** Gracz w wersji, którą mogą zobaczyć wszyscy. */
export type PublicPlayer = {
  id: string
  name: string
  score: number
  connected: boolean
}

/** Gracz widziany na jego własnym telefonie. */
export type Me = { id: string; name: string; score: number }

export type JoinReply = { ok: true; token: string } | { ok: false; error: string }

/** Serwer → telefon. `me` to null, gdy serwer nie zna tego telefonu. */
export type PhoneEvents = {
  me: (me: Me | null) => void
}

/** Telefon → serwer. */
export type PhoneRequests = {
  join: (name: string, reply: (result: JoinReply) => void) => void
}

/** Serwer → telewizor. */
export type TvEvents = {
  join: (info: JoinInfo) => void
  state: (state: TvState) => void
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
}
