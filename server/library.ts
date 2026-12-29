import type { ImportReport, LibraryCategory, LibrarySong, Song } from '../shared/types.ts'
import type { Game } from './game.ts'
import type { Playlists } from './playlist.ts'
import { checkSong, type CheckedSong } from './songs.ts'

export const OWN = 'Moje piosenki'
export const STARTING = 'Startowe'

export type StoredSong = LibrarySong & {
  category: string
  /** Kategoria piosenek spoza pliku. Taka piosenka zostaje, nawet gdy nowy plik jej nie ma. */
  home?: string
  /** Pola poprawione w panelu. Wygrywają z danymi z ponownie wczytanego pliku. */
  fixes?: Partial<Song>
  /** ID filmu sprzed poprawienia linku. Po nim poznajemy tę piosenkę w pliku. */
  originalId?: string
  /** Prowadzący zapisał ją przez "Popraw", więc nie jest już niepewna. */
  checked?: boolean
}

export type EditResult = { ok: true } | { ok: false; error: string }

/** Wszystkie piosenki, z których układa się playlisty. Playlisty mają własne kopie. */
export class Library {
  constructor(public songs: StoredSong[] = []) {}

  find(videoId: unknown) {
    return this.songs.find((song) => song.videoId === videoId)
  }

  inCategory(category: unknown) {
    return this.songs.filter((song) => song.category === category)
  }

  /** Wczytuje treść pliku biblioteka.json. Zły plik niczego nie zmienia. */
  import(text: unknown): ImportReport {
    const failed = (error: string, skipped: string[] = []): ImportReport => ({ ok: false, error, skipped })
    let data: { version?: unknown; categories?: unknown } | null
    try {
      data = JSON.parse(String(text).replace(/^\uFEFF/, ''))
    } catch {
      return failed('To nie jest poprawny plik JSON.')
    }
    if (data?.version !== 1 || !Array.isArray(data.categories)) {
      return failed('To nie wygląda na plik biblioteki (brakuje "version": 1 albo "categories").')
    }

    // Obecny link jest ważniejszy niż dawny, dlatego trafia do mapy jako drugi.
    const known = new Map<string, StoredSong>()
    for (const song of this.songs) if (song.originalId) known.set(song.originalId, song)
    for (const song of this.songs) known.set(song.videoId, song)

    const songs = new Map<string, StoredSong>()
    const skipped: string[] = []
    data.categories.forEach((group, groupIndex) => {
      const category = typeof group?.name === 'string' ? group.name.trim() : ''
      if (!category || !Array.isArray(group.songs)) {
        skipped.push(`Kategoria ${groupIndex + 1}: brakuje nazwy albo listy piosenek.`)
        return
      }
      group.songs.forEach((entry: unknown, index: number) => {
        const { title, durationSec, uncertain } = (entry ?? {}) as Partial<LibrarySong>
        const name = `${category}, piosenka ${index + 1} (${typeof title === 'string' && title.trim() ? title.trim() : 'bez tytułu'})`
        const result = checkSong(entry)
        if ('problem' in result) return void skipped.push(`${name}: ${result.problem}`)

        const before = known.get(result.song.videoId)
        const { fixes, originalId, home, checked } = before ?? {}
        const videoId = before?.videoId ?? result.song.videoId
        const song: StoredSong = {
          ...result.song,
          ...fixes,
          videoId,
          category,
          // Poprawiony link to inny film, więc długość z pliku już go nie opisuje.
          ...(isDuration(durationSec) && videoId === result.song.videoId && { durationSec }),
          ...(uncertain === true && !checked && { uncertain }),
          ...(home && { home }),
          ...(fixes && { fixes }),
          ...(originalId && { originalId }),
          ...(checked && { checked }),
        }
        if (startsTooLate(song)) return void skipped.push(`${name}: startAt jest za końcem piosenki.`)
        const same = songs.get(song.videoId)
        if (same) {
          return void skipped.push(`${name}: ten sam film jest już w bibliotece jako „${same.title}” (${same.category}).`)
        }
        songs.set(song.videoId, song)
      })
    })
    if (songs.size === 0) return failed('W pliku nie ma ani jednej poprawnej piosenki. Biblioteka się nie zmieniła.', skipped)

    const count = songs.size
    for (const song of this.songs) {
      if (song.home && !songs.has(song.videoId)) songs.set(song.videoId, { ...song, category: song.home })
    }
    this.songs = [...songs.values()]
    return { ok: true, count, skipped }
  }

  /** Piosenka dodana z linku. Wpisane dane są poprawkami, więc plik ich nie nadpisze. */
  addOwn(data: unknown): EditResult {
    const result = checkSong(data)
    if ('problem' in result) return { ok: false, error: `Nie zapisano: ${result.problem}` }
    const { song } = result
    const same = this.find(song.videoId)
    if (same) return { ok: false, error: alreadyThere(same) }
    const { title, artist, startAt } = song
    const fixes = { title, artist, ...(startAt !== undefined && { startAt }) }
    this.songs = [...this.songs, { ...song, category: OWN, home: OWN, fixes, checked: true }]
    return { ok: true }
  }

  /**
   * Zapisuje poprawki. Pamięta tylko pola, które naprawdę się zmieniły. `checked`: prowadzący
   * obejrzał wszystkie dane, więc piosenka przestaje być niepewna.
   */
  fix(videoId: string, song: CheckedSong, checked: boolean) {
    this.songs = this.songs.map((old) => {
      if (old.videoId !== videoId) return old
      const { uncertain, durationSec, startAt, ...rest } = old
      const fixes: Partial<Song> = { ...old.fixes }
      if (song.title !== old.title) fixes.title = song.title
      if (song.artist !== old.artist) fixes.artist = song.artist
      if (song.videoId !== videoId) fixes.url = song.url
      // Skasowany start zapisujemy jako 0, żeby plik go nie przywrócił.
      if ((song.startAt ?? 0) !== (startAt ?? 0)) fixes.startAt = song.startAt ?? 0
      const sameFilm = song.videoId === videoId
      return {
        ...rest,
        ...song,
        fixes,
        ...(checked ? { checked } : uncertain && { uncertain }),
        ...(sameFilm ? durationSec && { durationSec } : { originalId: old.originalId ?? videoId }),
      }
    })
  }

  /** Kategorie w kolejności z pliku, bez pól, których panel nie potrzebuje. */
  view(): LibraryCategory[] {
    const groups = new Map<string, LibrarySong[]>()
    for (const { videoId, url, title, artist, startAt, durationSec, uncertain, category } of this.songs) {
      if (!groups.has(category)) groups.set(category, [])
      groups.get(category)!.push({ videoId, url, title, artist, startAt, durationSec, uncertain })
    }
    return [...groups].map(([name, songs]) => ({ name, songs }))
  }
}

export const startingLibrary = (songs: CheckedSong[]) =>
  new Library(songs.map((song) => ({ ...song, category: STARTING, home: STARTING })))

/** "Popraw": zmienia piosenkę w bibliotece, w playliście gry i w zapisanych playlistach. */
export function editSong(
  { library, playlists, game }: { library: Library; playlists: Playlists; game: Game },
  videoId: unknown,
  data: unknown,
  checked = true,
): EditResult {
  const failed = (error: string): EditResult => ({ ok: false, error })
  const inLibrary = library.find(videoId)
  const place = game.songs.findIndex((song) => song.videoId === videoId)
  if (typeof videoId !== 'string' || (!inLibrary && place < 0)) return failed('Nie ma już takiej piosenki.')

  const result = checkSong(data)
  if ('problem' in result) return failed(`Nie zapisano: ${result.problem}`)
  const { song } = result
  if (song.videoId !== videoId) {
    if (place >= 0 && place < game.lockedSongs) {
      return failed('Ta piosenka trwa albo już grała. Link zmienisz dopiero po „Nowej grze”.')
    }
    const same = library.find(song.videoId) ?? game.songs.find((other) => other.videoId === song.videoId)
    if (same) return failed(alreadyThere(same))
  } else if (startsTooLate({ ...song, durationSec: inLibrary?.durationSec })) {
    return failed('Nie zapisano: startAt jest za końcem piosenki.')
  }
  library.fix(videoId, song, checked)
  playlists.replace(videoId, song)
  return { ok: true }
}

/** "Zacznij od tego miejsca": zmienia sam start, reszta danych zostaje bez zmian. */
export function setStart(
  parts: { library: Library; playlists: Playlists; game: Game },
  videoId: unknown,
  startAt: unknown,
): EditResult {
  const song = parts.library.find(videoId)
  if (!song) return { ok: false, error: 'Nie ma już takiej piosenki.' }
  return editSong(parts, videoId, { ...song, startAt }, false)
}

export const alreadyThere = ({ title }: { title: string }) => `Ten film jest już na liście jako „${title}”.`

const isDuration = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value > 0

const startsTooLate = ({ startAt, durationSec }: Pick<LibrarySong, 'startAt' | 'durationSec'>) =>
  !!startAt && !!durationSec && startAt >= durationSec
