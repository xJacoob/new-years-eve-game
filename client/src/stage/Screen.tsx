import { useEffect, useMemo } from 'react'
import { paint, toTexture } from './canvas.ts'
import { drawScreen, SCREEN_HEIGHT, SCREEN_WIDTH, type ScreenContent } from './drawScreen.ts'
import { curvedPlane } from './geometry.ts'
import { WALL_RADIUS } from './theme.ts'

const HALF_ANGLE = 0.62
const BOTTOM = 3.62
const TOP = 6.82

/** Wygięty ekran nad graczami. Obraz rysujemy od nowa tylko wtedy, gdy zmieni się treść. */
export function Screen({ content }: { content: ScreenContent }) {
  const { canvas, texture } = useMemo(() => {
    const canvas = paint(SCREEN_WIDTH, SCREEN_HEIGHT, () => {})
    return { canvas, texture: toTexture(canvas) }
  }, [])
  const surface = useMemo(() => curvedPlane(WALL_RADIUS - 0.25, HALF_ANGLE, BOTTOM, TOP), [])

  const key = JSON.stringify(content)
  useEffect(() => {
    drawScreen(canvas.getContext('2d')!, content)
    texture.needsUpdate = true
  }, [key, canvas, texture])

  return (
    <mesh geometry={surface}>
      <meshBasicMaterial map={texture} alphaTest={0.5} toneMapped={false} />
    </mesh>
  )
}
