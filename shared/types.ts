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

/** Wiadomości, które serwer wysyła do telewizora. */
export type TvEvents = {
  join: (info: JoinInfo) => void
}

/** Wiadomości, które serwer wysyła do panelu prowadzącego. */
export type HostEvents = {
  songs: (summary: { count: number; problems: string[] }) => void
}
