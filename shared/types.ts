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
  players: (players: PublicPlayer[]) => void
}

/** Serwer → panel prowadzącego. */
export type HostEvents = {
  songs: (summary: { count: number; problems: string[] }) => void
  players: (players: PublicPlayer[]) => void
}
