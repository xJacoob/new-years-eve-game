import { useEffect, useMemo } from 'react'
import { AdditiveBlending, Color, ExtrudeGeometry, ShapeGeometry } from 'three'
import { fitFont, font, paint, toTexture } from './canvas.ts'
import { roundedRect } from './geometry.ts'
import { COLORS, NO_REFLECTION } from './theme.ts'

const WIDTH = 1.14
const HEIGHT = 0.8
const PIXELS = 512

/** Pulpit z kolorową tablicą: imię i punkty. Pod nim plama światła w kolorze gracza. */
export function Desk({ name, score, color }: { name: string; score: number; color: string }) {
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
    drawPlate(canvas.getContext('2d')!, canvas.width, canvas.height, name, score, color)
    texture.needsUpdate = true
  }, [canvas, texture, name, score, color])

  const pool = useMemo(() => toTexture(paint(128, 128, drawPool)), [])

  return (
    <group>
      <group position={[0, 1, 0]} rotation-x={-0.1}>
        <mesh geometry={board} position-z={-0.075}>
          <meshBasicMaterial color={COLORS.bulb} />
        </mesh>
        <mesh geometry={front}>
          <meshBasicMaterial map={texture} toneMapped={false} />
        </mesh>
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
        <planeGeometry args={[2.1, 1.7]} />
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

function drawPlate(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  name: string,
  score: number,
  color: string,
) {
  const dark = new Color(color).multiplyScalar(0.5).getStyle()
  ctx.fillStyle = color
  ctx.fillRect(0, 0, w, h)
  ctx.fillStyle = dark
  ctx.fillRect(0, h * 0.44, w, h)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = COLORS.white
  fitFont(ctx, name, w * 0.92, 158)
  ctx.fillText(name, w / 2, h * 0.24)
  ctx.font = font(214)
  ctx.fillText(String(score), w / 2, h * 0.75)
}

function drawPool(ctx: CanvasRenderingContext2D, size: number) {
  const light = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  light.addColorStop(0, 'rgba(255, 255, 255, 0.55)')
  light.addColorStop(1, 'rgba(255, 255, 255, 0)')
  ctx.fillStyle = light
  ctx.fillRect(0, 0, size, size)
}
