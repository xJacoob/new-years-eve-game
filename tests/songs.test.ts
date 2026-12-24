import { describe, expect, it } from 'vitest'
import { checkSongs, getVideoId } from '../server/songs.ts'
import { songs as realSongs } from '../songs.ts'

const ID = 'dQw4w9WgXcQ'
const song = { url: `https://youtu.be/${ID}`, title: 'T', artist: 'A' }

describe('getVideoId', () => {
  it.each([
    `https://www.youtube.com/watch?v=${ID}`,
    `https://youtube.com/watch?list=abc&v=${ID}&t=30s`,
    `https://m.youtube.com/watch?v=${ID}`,
    `https://music.youtube.com/watch?v=${ID}&si=x`,
    `https://youtu.be/${ID}?si=abc`,
    `https://www.youtube.com/shorts/${ID}`,
    `  https://youtu.be/${ID}  `,
  ])('czyta %s', (url) => expect(getVideoId(url)).toBe(ID))

  it.each(['', 'abc', 'https://vimeo.com/123', 'https://www.youtube.com/watch?v=krotkie', 'https://www.youtube.com/'])(
    'odrzuca "%s"',
    (url) => expect(getVideoId(url)).toBeNull(),
  )
})

describe('checkSongs', () => {
  it('przepuszcza przykłady z songs.ts', () => {
    expect(checkSongs(realSongs).problems).toEqual([])
  })

  it('opisuje błędy i zostawia dobre piosenki', () => {
    const { songs, problems } = checkSongs([
      song,
      { ...song, title: 'Duplikat' },
      { ...song, url: 'zły link' },
      { ...song, artist: ' ' },
      { ...song, startAt: -5 },
    ])
    expect(songs).toHaveLength(1)
    expect(problems).toHaveLength(4)
    expect(problems[0]).toContain('Duplikat')
  })
})
