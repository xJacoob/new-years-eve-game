import type { PlaylistView } from '../shared/types.ts'
import { cleanName, sameName, type Game } from './game.ts'
import type { CheckedSong } from './songs.ts'

export type SavedPlaylist = { name: string; songs: CheckedSong[] }

export const MAX_PLAYLIST_NAME = 40
/** Tyle ostatnich zmian playlisty da się cofnąć. */
const MAX_HISTORY = 50

/**
 * Playlista gry i playlisty zapisane pod nazwą. Każda zmiana to nowa kolejność piosenek dla
 * `game.arrange`, które samo pilnuje, żeby nie ruszyć zagranych i nie wpuścić powtórek.
 * Metody zwracają true, gdy coś się zmieniło.
 */
export class Playlists {
  /** Playlista sprzed każdej zmiany. Całą, bo po "Nowej grze" zagrane znów można ruszać. */
  private history: { label: string; songs: CheckedSong[] }[] = []

  constructor(
    private readonly game: Game,
    readonly saved: SavedPlaylist[] = [],
    private readonly random: () => number = Math.random,
  ) {}

  add(songs: CheckedSong[], label = 'dodanie') {
    return this.change(label, [...this.game.songs, ...songs.map(plain)])
  }

  /** Dodaje losowe piosenki spośród podanych, bez tych z playlisty. Zwraca, ile doszło. */
  addRandom(songs: CheckedSong[], count: number) {
    if (!Number.isInteger(count) || count < 1) return 0
    const present = new Set(this.game.songs.map((song) => song.videoId))
    const chosen = shuffled(songs.filter((song) => !present.has(song.videoId)), this.random).slice(0, count)
    return this.add(chosen, 'losowanie') ? chosen.length : 0
  }

  /** Poprawione dane trafiają wszędzie, także do historii, żeby "Cofnij" nie przywróciło błędu. */
  replace(videoId: string, song: CheckedSong) {
    this.game.replaceSong(videoId, plain(song))
    for (const list of [...this.saved, ...this.history]) {
      if (!list.songs.some((old) => old.videoId === videoId)) continue
      // Nowy film mógł już być na tej liście. Wtedy zostaje raz.
      list.songs = list.songs
        .filter((old) => old.videoId === videoId || old.videoId !== song.videoId)
        .map((old) => (old.videoId === videoId ? plain(song) : old))
    }
  }

  remove(videoId: string) {
    return this.change(
      'usunięcie',
      this.game.songs.filter((song) => song.videoId !== videoId),
    )
  }

  /** `to` to miejsce na całej liście, licząc od zera. */
  move(videoId: string, to: number) {
    const from = this.game.songs.findIndex((song) => song.videoId === videoId)
    if (from < this.game.lockedSongs || !Number.isInteger(to)) return false
    const songs = [...this.game.songs]
    const [song] = songs.splice(from, 1)
    songs.splice(Math.max(this.game.lockedSongs, to), 0, song!)
    return this.change('przesunięcie', songs)
  }

  /** Miesza tylko piosenki, które jeszcze nie grały. */
  shuffle() {
    return this.change('mieszanie', shuffled(this.game.songs.slice(this.game.lockedSongs), this.random))
  }

  clear() {
    return this.change('wyczyszczenie', [])
  }

  /** Cofa ostatnią zmianę playlisty. Piosenki zagrane w międzyczasie zostają na miejscu. */
  undo() {
    const last = this.history.pop()
    if (!last) return false
    this.game.arrange(last.songs)
    return true
  }

  /** Zapisuje całą playlistę gry pod nazwą. Ta sama nazwa nadpisuje poprzednią. */
  save(rawName: unknown) {
    const name = typeof rawName === 'string' ? cleanName(rawName).slice(0, MAX_PLAYLIST_NAME).trim() : ''
    if (!name || this.game.songs.length === 0) return false
    const songs = [...this.game.songs]
    const existing = this.find(name)
    if (existing) existing.songs = songs
    else this.saved.push({ name, songs })
    return true
  }

  load(name: unknown) {
    const playlist = this.find(name)
    return !!playlist && this.change('wczytanie', playlist.songs)
  }

  forget(name: unknown) {
    const playlist = this.find(name)
    if (!playlist) return false
    this.saved.splice(this.saved.indexOf(playlist), 1)
    return true
  }

  view(): PlaylistView {
    return {
      songs: this.game.songs.map(plain),
      saved: this.saved.map(({ name, songs }) => ({ name, count: songs.length })),
      undo: this.history.at(-1)?.label ?? null,
    }
  }

  private find(name: unknown) {
    return typeof name === 'string' ? this.saved.find((other) => sameName(other.name, name)) : undefined
  }

  private change(label: string, songs: CheckedSong[]) {
    const before = this.game.songs
    if (!this.game.arrange(songs)) return false
    this.history = [...this.history, { label, songs: before }].slice(-MAX_HISTORY)
    return true
  }
}

/** Playlista trzyma tylko to, co potrzebne do grania, bez pól biblioteki. */
const plain = ({ videoId, title, artist, url, startAt }: CheckedSong): CheckedSong => ({
  videoId,
  title,
  artist,
  url,
  ...(startAt !== undefined && { startAt }),
})

/** Nowa, wymieszana kopia listy (algorytm Fishera-Yatesa: każda kolejność jest równie możliwa). */
export function shuffled<T>(list: T[], random: () => number): T[] {
  const result = [...list]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[result[i], result[j]] = [result[j]!, result[i]!]
  }
  return result
}
