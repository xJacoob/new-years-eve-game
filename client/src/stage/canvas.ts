import { CanvasTexture, SRGBColorSpace } from 'three'
import { FAMILY } from '../font.ts'

// Rysowanie napisów i wzorów na zwykłym płótnie 2D, które potem trafia na obiekty 3D.

export const font = (size: number, weight = 800) => `${weight} ${size}px "${FAMILY}", sans-serif`

export function paint(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, width: number, height: number) => void,
) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  draw(canvas.getContext('2d')!, width, height)
  return canvas
}

export function toTexture(canvas: HTMLCanvasElement) {
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 8 // ostry obraz także pod kątem
  return texture
}

/** Zmniejsza czcionkę, aż tekst się zmieści. */
export function fitFont(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  size: number,
  weight = 800,
) {
  ctx.font = font(size, weight)
  const width = ctx.measureText(text).width
  if (width > maxWidth) ctx.font = font(Math.floor((size * maxWidth) / width), weight)
}

/** Powtarzalna "losowość": scena wygląda tak samo przy każdym uruchomieniu. */
export function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
