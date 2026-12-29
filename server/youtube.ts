import type { LookUpResult } from '../shared/types.ts'
import { getVideoId } from './songs.ts'

const TIMEOUT_MS = 5000

/** Dopiski z tytułów filmów, które nie należą do tytułu piosenki. */
const EXTRAS =
  /\s*[([][^)\]]*\b(official|video|audio|lyrics?|visuali[sz]er|teledysk|tekst|napisy|hd|hq|4k|mv|remastered)\b[^)\]]*[)\]]/gi

/** Zgaduje tytuł i wykonawcę z nazwy filmu i kanału. Prowadzący i tak może je poprawić. */
export function guessSong(videoTitle: string, channel: string): { title: string; artist: string } {
  const name = videoTitle.replace(EXTRAS, '').trim() || videoTitle.trim()
  // Kanały "Wykonawca - Topic" YouTube tworzy sam. Film ma tam w nazwie sam tytuł.
  const topic = /^(.+) - Topic$/.exec(channel.trim())
  if (topic) return { title: name, artist: topic[1]! }
  const parts = /^(.+?)\s+[-–—]\s+(.+)$/.exec(name)
  if (parts) return { artist: parts[1]!.trim(), title: parts[2]!.trim() }
  return { title: name, artist: channel.replace(/VEVO$/, '').trim() }
}

/** Pyta YouTube o nazwę filmu przez oEmbed. Nie wymaga klucza API. */
export async function lookUpSong(link: unknown, request: typeof fetch = fetch): Promise<LookUpResult> {
  const videoId = typeof link === 'string' ? getVideoId(link) : null
  if (!videoId) return { ok: false, error: 'To nie jest poprawny link do filmu na YouTube.', manual: false }

  const url = `https://www.youtube.com/watch?v=${videoId}`
  try {
    const response = await request(
      `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(url)}`,
      { signal: AbortSignal.timeout(TIMEOUT_MS) },
    )
    if (response.status === 401 || response.status === 403) {
      return { ok: false, error: 'YouTube nie pozwala odtwarzać tego filmu poza swoją stroną. Znajdź inny link.', manual: false }
    }
    if (response.status === 400 || response.status === 404) {
      return { ok: false, error: 'Taki film nie istnieje albo jest prywatny.', manual: false }
    }
    if (!response.ok) throw new Error(String(response.status))
    const { title, author_name } = (await response.json()) as { title?: unknown; author_name?: unknown }
    if (typeof title !== 'string' || !title.trim()) throw new Error('brak tytułu')
    return { ok: true, url, ...guessSong(title, typeof author_name === 'string' ? author_name : '') }
  } catch {
    return { ok: false, error: 'YouTube nie podał danych filmu. Wpisz tytuł i wykonawcę ręcznie.', manual: true }
  }
}
