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

/** Oddziela dobre piosenki od błędnych i opisuje problemy po polsku. */
export function checkSongs(list: Song[]): { songs: CheckedSong[]; problems: string[] } {
  const songs: CheckedSong[] = []
  const problems: string[] = []
  const seen = new Map<string, number>()

  list.forEach((song, index) => {
    const number = index + 1
    const name = `Piosenka ${number} (${song.title?.trim() || 'bez tytułu'})`

    if (!song.title?.trim() || !song.artist?.trim()) {
      problems.push(`${name}: brakuje tytułu albo wykonawcy.`)
      return
    }
    const videoId = getVideoId(song.url ?? '')
    if (!videoId) {
      problems.push(`${name}: to nie jest poprawny link do filmu na YouTube.`)
      return
    }
    if (song.startAt !== undefined && !(Number.isFinite(song.startAt) && song.startAt >= 0)) {
      problems.push(`${name}: startAt musi być liczbą sekund, np. 45.`)
      return
    }
    const earlier = seen.get(videoId)
    if (earlier) {
      problems.push(`${name}: ten sam film jest już jako piosenka ${earlier}.`)
      return
    }
    seen.set(videoId, number)
    songs.push({ ...song, videoId })
  })

  return { songs, problems }
}
