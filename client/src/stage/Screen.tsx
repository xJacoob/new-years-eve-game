import { useEffect, useMemo, useState } from 'react'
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

  const cover = useCover(content.kind === 'answer' ? content.answer.cover : null)
  const key = JSON.stringify(content)
  useEffect(() => {
    drawScreen(canvas.getContext('2d')!, content, cover)
    texture.needsUpdate = true
  }, [key, cover, canvas, texture])

  return (
    <mesh geometry={surface}>
      <meshBasicMaterial map={texture} alphaTest={0.5} toneMapped={false} />
    </mesh>
  )
}

/** Ładuje okładkę. Gdy się nie uda (np. brak internetu), ekran pokazuje sam tytuł. */
function useCover(url: string | null) {
  const [loaded, setLoaded] = useState<HTMLImageElement | null>(null)
  useEffect(() => {
    setLoaded(null)
    if (!url) return
    const image = new Image()
    image.crossOrigin = 'anonymous' // bez tego 3D nie może użyć obrazka z innej strony
    image.onload = () => setLoaded(image)
    image.src = url
    return () => {
      image.onload = null
    }
  }, [url])
  return loaded
}
