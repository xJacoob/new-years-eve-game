import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { AdditiveBlending, Color, ExtrudeGeometry, type MeshBasicMaterial, ShapeGeometry } from 'three'
import { fitFont, font, paint, toTexture } from './canvas.ts'
import { roundedRect } from './geometry.ts'
import type { Look } from './looks.ts'
import { COLORS, NO_REFLECTION } from './theme.ts'

const WIDTH = 1.14
const HEIGHT = 0.8
const PIXELS = 512

/** Pulpit z kolorową tablicą: imię i punkty. Pod nim plama światła w kolorze gracza. */
export function Desk(props: {
  name: string
  score: number
  look: Look
  /** Zablokowany: szara tablica. */
  grey?: boolean
  /** Odpowiada: tablica zostaje jasna, gdy sala ciemnieje. */
  lit?: boolean
}) {
  const { name, score, look, grey, lit } = props
  const color = grey ? '#6d7180' : look.color
  const ink = grey ? 'light' : look.ink
  const pool = useMemo(() => toTexture(paint(128, 128, drawPool)), [])

  return (
    <group>
      <group position={[0, 1, 0]} rotation-x={-0.1}>
        <Board name={name} score={score} color={color} ink={ink} edge={grey ? '#9a9ca6' : lit ? '#ffffff' : COLORS.bulb} lit={lit} />
      </group>
      <mesh position={[0, 0.34, -0.06]}>
        <boxGeometry args={[0.2, 0.6, 0.1]} />
        <meshStandardMaterial color="#1a1f38" roughness={0.4} metalness={0.4} />
      </mesh>
      <mesh position={[0, 0.03, -0.04]}>
        <boxGeometry args={[0.62, 0.06, 0.42]} />
        <meshStandardMaterial color="#1a1f38" roughness={0.4} metalness={0.4} />
      </mesh>
      <mesh position={[0, 0.012, 0.25]} rotation-x={-Math.PI / 2} layers={NO_REFLECTION}>
        <planeGeometry args={lit ? [3.4, 2.8] : [2.1, 1.7]} />
        <meshBasicMaterial
          map={pool}
          color={color}
          transparent
          depthWrite={false}
          blending={AdditiveBlending}
        />
      </mesh>
    </group>
  )
}

/** Kolorowa tablica z imieniem i punktami. Wisi na pulpicie, a w finale także na podium. */
export function Board(props: {
  name: string
  score: number
  color: string
  ink: Look['ink']
  edge: string
  lit?: boolean
}) {
  const { name, score, color, ink, edge, lit } = props
  const { board, front } = useMemo(() => {
    const shape = roundedRect(WIDTH, HEIGHT, 0.07)
    const front = new ShapeGeometry(shape, 8)
    // Współrzędne obrazka od 0 do 1 zamiast w metrach.
    const uv = front.attributes.uv!
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, uv.getX(i) / WIDTH + 0.5, uv.getY(i) / HEIGHT + 0.5)
    }
    const board = new ExtrudeGeometry(roundedRect(WIDTH + 0.06, HEIGHT + 0.06, 0.09), {
      depth: 0.07,
      bevelEnabled: false,
    })
    return { board, front }
  }, [])

  const { canvas, texture } = useMemo(() => {
    const canvas = paint(PIXELS, Math.round((PIXELS * HEIGHT) / WIDTH), () => {})
    return { canvas, texture: toTexture(canvas) }
  }, [])
  useEffect(() => {
    drawPlate(canvas.getContext('2d')!, canvas.width, canvas.height, name, score, color, ink)
    texture.needsUpdate = true
  }, [canvas, texture, name, score, color, ink])

  const face = useRef<MeshBasicMaterial>(null)
  useFrame(({ gl }) => {
    face.current!.color.setScalar(lit ? 1 / gl.toneMappingExposure : 1)
  })

  return (
    <>
      <mesh geometry={board} position-z={-0.075}>
        <meshBasicMaterial color={edge} />
      </mesh>
      <mesh geometry={front}>
        <meshBasicMaterial ref={face} map={texture} />
      </mesh>
    </>
  )
}

function drawPlate(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  name: string,
  score: number,
  color: string,
  ink: Look['ink'],
) {
  const lines = splitName(ctx, name, w * 0.93)
  // Dwie linie imienia dostają więcej miejsca kosztem punktów.
  const split = lines.length > 1 ? h * 0.56 : h * 0.45
  ctx.fillStyle = color
  ctx.fillRect(0, 0, w, h)
  ctx.fillStyle = new Color(color).multiplyScalar(0.34).getStyle()
  ctx.fillRect(0, split, w, h)

  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = ink === 'light' ? COLORS.white : COLORS.night
  const size = lines.length > 1 ? 108 : 162
  lines.forEach((line, i) => {
    fitFont(ctx, line, w * 0.93, size)
    ctx.fillText(line, w / 2, (split / lines.length) * (i + 0.5) + size * 0.05)
  })
  ctx.fillStyle = COLORS.white
  fitFont(ctx, String(score), w * 0.93, lines.length > 1 ? 172 : 214)
  ctx.fillText(String(score), w / 2, (split + h) / 2 + 8)
}

/** Długie imię łamie na dwie linie: na spacji blisko środka, a bez spacji z dywizem. */
function splitName(ctx: CanvasRenderingContext2D, name: string, maxWidth: number) {
  ctx.font = font(112)
  if (ctx.measureText(name).width <= maxWidth) return [name]
  const middle = name.length / 2
  const spaces = [...name.matchAll(/ /g)].map((match) => match.index)
  const space = spaces.sort((a, b) => Math.abs(a - middle) - Math.abs(b - middle))[0]
  if (space !== undefined) return [name.slice(0, space), name.slice(space + 1)]
  const half = Math.ceil(middle)
  return [`${name.slice(0, half)}-`, name.slice(half)]
}

function drawPool(ctx: CanvasRenderingContext2D, size: number) {
  const light = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  light.addColorStop(0, 'rgba(255, 255, 255, 0.55)')
  light.addColorStop(1, 'rgba(255, 255, 255, 0)')
  ctx.fillStyle = light
  ctx.fillRect(0, 0, size, size)
}
