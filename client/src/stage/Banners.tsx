import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import type { Group } from 'three'
import type { PublicPlayer } from '../../../shared/types.ts'
import { fitFont, font, paint, toTexture } from './canvas.ts'
import { bannerPlace } from './layout.ts'
import { lookOf } from './looks.ts'
import { COLORS, NO_REFLECTION } from './theme.ts'
import { wrap } from './wrap.ts'

const WIDTH = 3.1
const HEIGHT = 1.55

/** Transparenty ze zdaniami graczy. Podnoszą się, gdy kamera obraca się na publiczność. */
export function Banners({ players, up }: { players: PublicPlayer[]; up: boolean }) {
  const authors = players.filter((player) => player.thought)
  return authors.map((player, i) => (
    <Banner
      key={player.id}
      name={player.name}
      text={player.thought!}
      seat={player.seat}
      up={up}
      place={bannerPlace(i, authors.length)}
      order={i}
    />
  ))
}

function Banner(props: {
  name: string
  text: string
  seat: number
  up: boolean
  place: ReturnType<typeof bannerPlace>
  order: number
}) {
  const { name, text, seat, up, place, order } = props
  const whole = useRef<Group>(null)
  const board = useRef<Group>(null)
  const raised = useRef(0)
  const { color, ink } = lookOf(seat)

  const texture = useMemo(
    () =>
      toTexture(
        paint(1024, 512, (ctx, w, h) => {
          ctx.fillStyle = color
          ctx.fillRect(0, 0, w, h)
          ctx.fillStyle = COLORS.white
          ctx.fillRect(16, 98, w - 32, h - 114)
          ctx.textAlign = 'center'
          ctx.textBaseline = 'middle'
          ctx.fillStyle = ink === 'dark' ? COLORS.night : COLORS.white
          fitFont(ctx, name, w - 60, 84, 900)
          ctx.fillText(name, w / 2, 54)

          // Największa czcionka, przy której całe zdanie mieści się na kartce.
          const [width, height] = [w - 84, h - 134]
          let size = 250
          let lines = [text]
          for (; size > 40; size -= 5) {
            ctx.font = font(size, 900)
            lines = wrap(text, width, (part) => ctx.measureText(part).width)
            const widest = Math.max(...lines.map((line) => ctx.measureText(line).width))
            if (widest <= width && lines.length * size * 0.95 <= height) break
          }
          ctx.fillStyle = COLORS.night
          lines.forEach((line, i) => {
            ctx.fillText(line, w / 2, 98 + (h - 114) / 2 + (i - (lines.length - 1) / 2) * size * 0.95 + size * 0.04)
          })
        }),
      ),
    [name, text, color, ink],
  )
  useEffect(() => () => texture.dispose(), [texture])

  useFrame(({ clock }, delta) => {
    raised.current += ((up ? 1 : 0) - raised.current) * Math.min(1, delta * (up ? 5 - order * 0.2 : 6))
    whole.current!.visible = raised.current > 0.02
    const t = clock.elapsedTime * 3 + order * 1.9
    // Podskakuje w rękach kibiców, ale lekko, żeby dało się czytać.
    board.current!.position.y = (raised.current - 1) * 3 + Math.abs(Math.sin(t)) * 0.07
    board.current!.rotation.z = Math.sin(t * 0.5) * 0.018
  })

  return (
    <group ref={whole} position={place.position} rotation-y={place.turn} scale={place.scale}>
      <group ref={board}>
        <mesh layers={NO_REFLECTION}>
          <planeGeometry args={[WIDTH, HEIGHT]} />
          <meshBasicMaterial map={texture} />
        </mesh>
        <mesh position-z={-0.02} layers={NO_REFLECTION}>
          <planeGeometry args={[WIDTH + 0.09, HEIGHT + 0.09]} />
          <meshBasicMaterial color={COLORS.gold} />
        </mesh>
        {[-1, 1].map((side) => (
          <mesh key={side} position={[side * (WIDTH / 2 - 0.3), -HEIGHT / 2 - 0.45, -0.05]} layers={NO_REFLECTION}>
            <cylinderGeometry args={[0.04, 0.04, 1.1, 8]} />
            <meshBasicMaterial color="#b98a52" />
          </mesh>
        ))}
      </group>
    </group>
  )
}
