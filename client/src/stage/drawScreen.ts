import type { Answer, PublicPlayer } from '../../../shared/types.ts'
import { fitFont, font, paint } from './canvas.ts'
import { lookOf } from './looks.ts'
import { COLORS } from './theme.ts'

export const SCREEN_WIDTH = 2048
export const SCREEN_HEIGHT = 640

/** Kolumny po bokach licznika z żarówek: margines i szerokość. */
const LEFT = 92
const COLUMN = 400

export type ScreenContent =
  | { kind: 'title'; title: string; note: string }
  /** Rok po obu stronach zwycięzcy, który stoi na tle środka ekranu. */
  | { kind: 'year' }
  | {
      kind: 'round'
      songNumber: number
      songCount: number
      points: number
      seconds: number
      note: string
      answering: string | null
    }
  | { kind: 'answer'; answer: Answer }
  | { kind: 'ranking'; left: string; right: string; players: PublicPlayer[] }

/**
 * Rysuje cały ekran sceny. Tytuł i okładka są tylko w `answer`, a to serwer wysyła dopiero
 * po odsłonięciu. W trakcie rundy jest tu wyłącznie stała atrapa.
 */
export function drawScreen(
  ctx: CanvasRenderingContext2D,
  content: ScreenContent,
  cover: HTMLImageElement | null,
) {
  const w = SCREEN_WIDTH
  const h = SCREEN_HEIGHT
  ctx.save()
  ctx.clearRect(0, 0, w, h)
  // Złota ramka, a w niej niebieskie tło.
  ctx.fillStyle = COLORS.gold
  panel(ctx, 4, 4, w - 8, h - 8, 74)
  ctx.fill()
  panel(ctx, 16, 16, w - 32, h - 32, 62)
  ctx.clip()
  const background = ctx.createRadialGradient(w / 2, h * 0.45, 60, w / 2, h / 2, w * 0.6)
  background.addColorStop(0, '#2149ea')
  background.addColorStop(0.55, COLORS.screen)
  background.addColorStop(1, '#0a1a75')
  ctx.fillStyle = background
  ctx.fillRect(0, 0, w, h)
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)'
  ctx.lineWidth = 26
  for (let x = -h; x < w; x += 130) {
    ctx.beginPath()
    ctx.moveTo(x, h)
    ctx.lineTo(x + h * 0.6, 0)
    ctx.stroke()
  }
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = COLORS.white

  if (content.kind === 'title') drawTitle(ctx, content)
  else if (content.kind === 'year') drawYear(ctx)
  else if (content.kind === 'round') drawRound(ctx, content)
  else if (content.kind === 'answer') drawAnswer(ctx, content.answer, cover)
  else drawRanking(ctx, content)
  ctx.restore()
}

type Content<Kind> = Extract<ScreenContent, { kind: Kind }>

function drawYear(ctx: CanvasRenderingContext2D) {
  ctx.textAlign = 'center'
  ctx.fillStyle = COLORS.gold
  ctx.font = font(560, 900)
  ctx.fillText('20', SCREEN_WIDTH * 0.17, SCREEN_HEIGHT * 0.8)
  ctx.fillText('27', SCREEN_WIDTH * 0.83, SCREEN_HEIGHT * 0.8)
}

function drawTitle(ctx: CanvasRenderingContext2D, { title, note }: Content<'title'>) {
  ctx.textAlign = 'center'
  fitFont(ctx, title, SCREEN_WIDTH - 240, 290, 900)
  ctx.fillText(title, SCREEN_WIDTH / 2, 372)
  ctx.fillStyle = COLORS.bulb
  fitFont(ctx, note, SCREEN_WIDTH - 240, 118, 700)
  ctx.fillText(note, SCREEN_WIDTH / 2, 530)
}

function drawRound(ctx: CanvasRenderingContext2D, content: Content<'round'>) {
  const w = SCREEN_WIDTH
  // Lewa kolumna kończy się przed licznikiem, także przy "40/40" i czterech cyfrach.
  ctx.textAlign = 'left'
  ctx.font = font(84, 700)
  ctx.fillText('Piosenka', LEFT, 132)
  const number = `${content.songNumber}/${content.songCount}`
  fitFont(ctx, number, COLUMN, 190)
  ctx.fillText(number, LEFT, 296)
  ctx.drawImage(hiddenTitle(), LEFT - 50, 318, COLUMN + 100, 262)

  const { answering, points } = content
  drawBulbNumber(ctx, points, w / 2, answering ? 292 : 348)

  ctx.textAlign = 'right'
  ctx.fillStyle = COLORS.white
  ctx.font = font(270)
  ctx.fillText(`${content.seconds} s`, w - LEFT, answering ? 320 : 370)
  if (!answering) {
    fitFont(ctx, content.note, COLUMN, 116, 700)
    ctx.fillText(content.note, w - LEFT, 510)
    return
  }
  // Złoty pas: kto odpowiada i o ile gra.
  ctx.fillStyle = COLORS.gold
  ctx.fillRect(0, 470, w, SCREEN_HEIGHT)
  ctx.fillStyle = COLORS.night
  ctx.textAlign = 'center'
  const text = `${answering} gra o ${points} punktów`
  fitFont(ctx, text, w - 200, 136, 900)
  ctx.fillText(text, w / 2, 590)
}

function drawAnswer(ctx: CanvasRenderingContext2D, answer: Answer, cover: HTMLImageElement | null) {
  const x = LEFT
  const y = 96
  const width = 760
  const height = (width * 9) / 16
  if (cover) {
    ctx.save()
    panel(ctx, x, y, width, height, 28)
    ctx.clip()
    // Miniatura YouTube ma proporcje 4:3 z czarnymi pasami. Bierzemy sam środek.
    const cut = Math.min(cover.naturalHeight, (cover.naturalWidth * 9) / 16)
    const top = (cover.naturalHeight - cut) / 2
    ctx.drawImage(cover, 0, top, cover.naturalWidth, cut, x, y, width, height)
    ctx.restore()
  }
  const left = cover ? x + width + 64 : x
  const room = SCREEN_WIDTH - left - LEFT
  ctx.textAlign = 'left'
  const lines = wrap(ctx, answer.title, room, 140)
  const size = lines.length > 1 ? 118 : 168
  let line = lines.length > 1 ? 180 : 236
  for (const text of lines) {
    fitFont(ctx, text, room, size, 900)
    ctx.fillText(text, left, line)
    line += size * 0.98
  }
  ctx.fillStyle = COLORS.bulb
  fitFont(ctx, answer.artist, room, 96, 700)
  ctx.fillText(answer.artist, left, line)

  const result = answer.winner ? `${answer.winner}: +${answer.points} punktów` : 'Nikt nie zgadł'
  ctx.fillStyle = answer.winner ? COLORS.gold : COLORS.white
  fitFont(ctx, result, room, 112, 900)
  ctx.fillText(result, left, 548)
}

/** Wszyscy gracze w trzech kolumnach, żeby wiersze były duże. */
function drawRanking(ctx: CanvasRenderingContext2D, { left, right, players }: Content<'ranking'>) {
  const w = SCREEN_WIDTH
  // Środek górnej krawędzi zasłania zegar, więc napisy są po bokach.
  ctx.textAlign = 'left'
  fitFont(ctx, left, 770, 80, 700)
  ctx.fillText(left, LEFT, 112)
  ctx.textAlign = 'right'
  ctx.fillStyle = COLORS.gold
  fitFont(ctx, right, 770, 80, 900)
  ctx.fillText(right, w - LEFT, 112)

  // Pełna tablica to 3 kolumny po 3 wiersze. Gdy graczy jest mniej, całość stoi na środku.
  const rows = Math.max(3, Math.ceil(players.length / 3))
  const columns = Math.max(1, Math.ceil(players.length / rows))
  // Kolumny możliwie równe: czterech graczy to 2 i 2, a nie 3 i 1.
  const short = Math.floor(players.length / columns)
  const longer = players.length % columns
  const used = short + (longer ? 1 : 0)
  const gap = 18
  const third = (w - 2 * 70 - 2 * gap) / 3
  const width = columns === 1 ? 960 : columns === 2 ? 780 : third
  const area = SCREEN_HEIGHT - 150 - 48
  const height = (area - (rows - 1) * gap) / rows
  const size = height * 0.82
  const left0 = (w - columns * width - (columns - 1) * gap) / 2
  const top0 = 146 + (area - used * height - (used - 1) * gap) / 2
  players.forEach((player, i) => {
    const inLonger = longer * used
    const column = i < inLonger ? Math.floor(i / used) : longer + Math.floor((i - inLonger) / short)
    const row = i < inLonger ? i % used : (i - inLonger) % short
    const x = left0 + column * (width + gap)
    const y = top0 + row * (height + gap)
    const first = player.place === 1
    ctx.fillStyle = first ? COLORS.gold : 'rgba(4, 8, 40, 0.62)'
    panel(ctx, x, y, width, height, 24)
    ctx.fill()
    // Pasek w kolorze gracza łączy wiersz z ludzikiem.
    ctx.fillStyle = lookOf(player.seat).color
    panel(ctx, x + 12, y + 14, 16, height - 28, 8)
    ctx.fill()
    const base = y + height / 2 + size * 0.34
    ctx.fillStyle = first ? COLORS.night : COLORS.white
    ctx.textAlign = 'right'
    ctx.font = font(size, 900)
    const score = String(player.score)
    ctx.fillText(score, x + width - 24, base)
    const place = `${player.place}.`
    const nameLeft = x + 48 + ctx.measureText('9. ').width
    const room = x + width - 48 - ctx.measureText(score).width - nameLeft
    ctx.textAlign = 'left'
    ctx.fillText(place, x + 44, base)
    fitFont(ctx, player.name, room, size, 700)
    ctx.fillText(player.name, nameLeft, base)
  })
}

/** Dzieli za długi tekst na dwie linie, na spacji blisko środka. */
function wrap(ctx: CanvasRenderingContext2D, text: string, room: number, size: number) {
  ctx.font = font(size, 900)
  if (ctx.measureText(text).width <= room) return [text]
  const spaces = [...text.matchAll(/ /g)].map((match) => match.index)
  const middle = text.length / 2
  const at = spaces.sort((a, b) => Math.abs(a - middle) - Math.abs(b - middle))[0]
  return at === undefined ? [text] : [text.slice(0, at), text.slice(at + 1)]
}

function panel(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
}

let title: HTMLCanvasElement | null = null
/**
 * Stała atrapa tytułu, zawsze taka sama. Safari nie umie rozmywać na płótnie, więc rysujemy
 * napis mikroskopijny i podwajamy go kilka razy. Zostają same miękkie plamy.
 */
function hiddenTitle() {
  if (!title) {
    title = paint(14, 8, (ctx) => {
      ctx.fillStyle = COLORS.white
      ctx.font = font(3.6)
      ctx.fillText('Tajny tytuł', 1.5, 3.6, 11)
      ctx.fillStyle = COLORS.bulb
      ctx.fillText('Wykonawca', 1.5, 6.8, 8)
    })
    for (let i = 0; i < 6; i++) {
      const smaller: HTMLCanvasElement = title
      title = paint(smaller.width * 2, smaller.height * 2, (ctx, w, h) => {
        ctx.imageSmoothingQuality = 'high'
        ctx.drawImage(smaller, 0, 0, w, h)
      })
    }
  }
  return title
}

// Cyfry z żarówek, 5 kolumn na 7 wierszy.
const DIGITS = [
  '01110 10001 10001 10001 10001 10001 01110',
  '00100 01100 00100 00100 00100 00100 01110',
  '01110 10001 00001 00110 01000 10000 11111',
  '11110 00001 00001 01110 00001 00001 11110',
  '00010 00110 01010 10010 11111 00010 00010',
  '11111 10000 11110 00001 00001 10001 01110',
  '01110 10000 10000 11110 10001 10001 01110',
  '11111 00001 00010 00100 01000 01000 01000',
  '01110 10001 10001 01110 10001 10001 01110',
  '01110 10001 10001 01111 00001 00001 01110',
].map((rows) => rows.split(' '))

const BULB = 36
let bulbs: { on: HTMLCanvasElement; off: HTMLCanvasElement } | null = null

function drawBulbNumber(ctx: CanvasRenderingContext2D, value: number, x: number, y: number) {
  bulbs ??= { on: paint(96, 96, drawBulb(true)), off: paint(96, 96, drawBulb(false)) }
  const text = String(value).padStart(4, ' ')
  const columns = text.length * 6 - 1
  const left = x - (columns * BULB) / 2
  const top = y - (7 * BULB) / 2

  ctx.fillStyle = 'rgba(4, 8, 40, 0.72)'
  panel(ctx, left - 32, top - 32, columns * BULB + 64, 7 * BULB + 64, 32)
  ctx.fill()

  const cells: { on: boolean; x: number; y: number }[] = []
  for (let row = 0; row < 7; row++) {
    for (let column = 0; column < columns; column++) {
      const digit = DIGITS[Number(text[Math.floor(column / 6)]?.trim() || NaN)]
      cells.push({
        on: digit?.[row]?.[column % 6] === '1',
        x: left + (column + 0.5) * BULB,
        y: top + (row + 0.5) * BULB,
      })
    }
  }
  // Najpierw zgaszone, potem zapalone, żeby poświata leżała na wierzchu.
  for (const on of [false, true]) {
    const size = on ? BULB * 1.9 : BULB
    for (const cell of cells) {
      if (cell.on === on) {
        ctx.drawImage(on ? bulbs.on : bulbs.off, cell.x - size / 2, cell.y - size / 2, size, size)
      }
    }
  }
}

const drawBulb = (on: boolean) => (ctx: CanvasRenderingContext2D) => {
  const light = ctx.createRadialGradient(48, 48, 0, 48, 48, 48)
  if (on) {
    light.addColorStop(0, '#ffffff')
    light.addColorStop(0.36, '#fff0c2')
    light.addColorStop(0.5, 'rgba(255, 196, 84, 0.75)')
    light.addColorStop(1, 'rgba(255, 160, 40, 0)')
  } else {
    light.addColorStop(0, 'rgba(255, 227, 163, 0.17)')
    light.addColorStop(0.62, 'rgba(255, 227, 163, 0.1)')
    light.addColorStop(0.66, 'rgba(255, 227, 163, 0)')
  }
  ctx.fillStyle = light
  ctx.fillRect(0, 0, 96, 96)
}
