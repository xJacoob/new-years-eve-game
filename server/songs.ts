import type { Song } from '../shared/types.ts'

/** Piosenka sprawdzona przez serwer, z wyciągniętym ID filmu. */
export type CheckedSong = Song & { videoId: string }

const VIDEO_ID = /^[\w-]{11}$/

/** Wyciąga 11-znakowe ID filmu z linku YouTube. Zwraca null, gdy link jest zły. */
export function getVideoId(link: string): string | null {
  let url: URL
  try {
    url = new URL(link.trim())
  } catch {
    return null
  }

  const site = url.hostname.replace(/^(www|m|music)\./, '')
  const [first, second] = url.pathname.split('/').filter(Boolean)

  let id: string | null | undefined
  if (site === 'youtu.be') {
    id = first
  } else if (site === 'youtube.com' || site === 'youtube-nocookie.com') {
    id = ['shorts', 'embed', 'live'].includes(first ?? '') ? second : url.searchParams.get('v')
  }
  return id && VIDEO_ID.test(id) ? id : null
}

/** Sprawdza jeden wpis, także z pliku, więc nie ufa nawet typom. Zwraca same znane pola. */
export function checkSong(entry: unknown): { song: CheckedSong } | { problem: string } {
  const { url, title, artist, startAt } = (entry ?? {}) as { [key in keyof Song]?: unknown }
  if (typeof title !== 'string' || !title.trim() || typeof artist !== 'string' || !artist.trim()) {
    return { problem: 'brakuje tytułu albo wykonawcy.' }
  }
  const videoId = typeof url === 'string' ? getVideoId(url) : null
  if (!videoId) return { problem: 'to nie jest poprawny link do filmu na YouTube.' }
  const song = { url: (url as string).trim(), title: title.trim(), artist: artist.trim(), videoId }
  if (startAt === undefined || startAt === null) return { song }
  if (typeof startAt !== 'number' || !Number.isFinite(startAt) || startAt < 0) {
    return { problem: 'startAt musi być liczbą sekund, np. 45.' }
  }
  return { song: { ...song, startAt } }
}

/** Oddziela dobre piosenki od błędnych i opisuje problemy po polsku. */
export function checkSongs(list: Song[]): { songs: CheckedSong[]; problems: string[] } {
  const songs: CheckedSong[] = []
  const problems: string[] = []
  const seen = new Map<string, number>()

  list.forEach((song, index) => {
    const number = index + 1
    const name = `Piosenka ${number} (${song?.title || 'bez tytułu'})`

    const result = checkSong(song)
    if ('problem' in result) {
      problems.push(`${name}: ${result.problem}`)
      return
    }
    const { videoId } = result.song
    const earlier = seen.get(videoId)
    if (earlier) {
      problems.push(`${name}: ten sam film jest już jako piosenka ${earlier}.`)
      return
    }
    seen.set(videoId, number)
    songs.push(result.song)
  })

  return { songs, problems }
}
