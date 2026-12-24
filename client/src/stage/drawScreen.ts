import { fitFont, font, paint } from './canvas.ts'
import { COLORS } from './theme.ts'

export const SCREEN_WIDTH = 2048
export const SCREEN_HEIGHT = 640

/** Kolumny po bokach licznika z żarówek: margines i szerokość. */
const LEFT = 92
const COLUMN = 400

export type ScreenContent = {
  songNumber: number
  songCount: number
  points: number
  seconds: number
  note: string
}

/** Rysuje cały ekran sceny. Prawdziwego tytułu tu nie ma: serwer wysyła go dopiero po odsłonięciu. */
export function drawScreen(ctx: CanvasRenderingContext2D, content: ScreenContent) {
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
  ctx.textAlign = 'left'
  ctx.fillStyle = COLORS.white
  // Lewa kolumna kończy się przed licznikiem, także przy "40/40" i czterech cyfrach.
  ctx.font = font(84, 700)
  ctx.fillText('Piosenka', LEFT, 132)
  const number = `${content.songNumber}/${content.songCount}`
  fitFont(ctx, number, COLUMN, 190)
  ctx.fillText(number, LEFT, 296)
  ctx.drawImage(hiddenTitle(), LEFT - 50, 318, COLUMN + 100, 262)

  drawBulbNumber(ctx, content.points, w / 2, 348)

  ctx.textAlign = 'right'
  ctx.fillStyle = COLORS.white
  ctx.font = font(270)
  ctx.fillText(`${content.seconds} s`, w - 100, 370)
  fitFont(ctx, content.note, COLUMN, 116, 700)
  ctx.fillText(content.note, w - 100, 510)
  ctx.restore()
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
