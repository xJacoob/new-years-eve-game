import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import type { Group } from 'three'
import { font, paint, toTexture } from './canvas.ts'
import { buildCrowd, crowdMaterial } from './crowdModel.ts'
import { CROWD_EYE } from './layout.ts'
import { COLORS, NO_REFLECTION, type Quality } from './theme.ts'

export type CrowdMood = 'calm' | 'dance' | 'joy' | 'boo'

/** Publiczność na trybunach. `lit`: kamera patrzy na nią, więc zapalają się tam światła. */
export function Crowd({ mood, lit, quality }: { mood: CrowdMood; lit: boolean; quality: Quality }) {
  const sectors = useMemo(() => buildCrowd(quality === 'high' ? 0.86 : 1.05), [quality])
  const material = useMemo(crowdMaterial, [])
  useEffect(() => () => sectors.forEach((sector) => sector.dispose()), [sectors])

  useFrame((_, delta) => {
    const { time, joy, boo, dance, level } = material.uniforms as Record<string, { value: number }>
    const follow = (uniform: { value: number } | undefined, target: number, speed: number) => {
      uniform!.value += (target - uniform!.value) * Math.min(1, delta * speed)
    }
    time!.value += Math.min(delta, 0.1)
    follow(joy, mood === 'joy' ? 1 : 0, 5)
    follow(boo, mood === 'boo' ? 1 : 0, 5)
    follow(dance, mood === 'dance' ? 1 : 0, 3)
    follow(level, lit ? 1.15 : 0.4, 4)
  })

  return (
    <group>
      {sectors.map((geometry, i) => (
        <mesh key={i} geometry={geometry} material={material} layers={NO_REFLECTION} />
      ))}
      {mood === 'boo' && <Boos />}
    </group>
  )
}

/** Kąt, wysokość i rozmiar dymków. Leżą nad głowami, z dala od transparentów. */
const BUBBLES = [
  [0.62, 7.6, 1.5],
  [0.27, 7.9, 1.15],
  [-0.12, 7.7, 1.6],
  [-0.48, 7.9, 1.2],
  [-0.8, 7.5, 1.5],
  [0.98, 7.6, 1.2],
] as const

/** Dymki "Buuu!", bo buczenia nie widać. */
function Boos() {
  const group = useRef<Group>(null)
  const texture = useMemo(
    () =>
      toTexture(
        paint(512, 256, (ctx, w, h) => {
          ctx.fillStyle = COLORS.white
          ctx.beginPath()
          ctx.ellipse(w / 2, h * 0.43, w * 0.48, h * 0.4, 0, 0, Math.PI * 2)
          ctx.moveTo(w * 0.36, h * 0.7)
          ctx.lineTo(w * 0.3, h * 0.98)
          ctx.lineTo(w * 0.52, h * 0.76)
          ctx.fill()
          ctx.fillStyle = COLORS.night
          ctx.font = font(170, 900)
          ctx.textAlign = 'center'
          ctx.textBaseline = 'middle'
          ctx.fillText('Buuu!', w / 2, h * 0.46)
        }),
      ),
    [],
  )
  useFrame(({ clock }) => {
    group.current!.children.forEach((bubble, i) => {
      // Każdy wyskakuje co chwilę, w innym momencie.
      const age = (clock.elapsedTime * 0.55 + i * 0.37) % 1
      const size = BUBBLES[i]![2] * Math.min(1, age * 7) * Math.min(1, (1 - age) * 9)
      bubble.scale.setScalar(Math.max(0.001, size))
      bubble.position.y = BUBBLES[i]![1] + age * 0.5
    })
  })
  return (
    <group ref={group} position={[0, 0, CROWD_EYE[2]]}>
      {BUBBLES.map(([angle, y]) => (
        <mesh
          key={angle}
          position={[Math.sin(angle) * 15.5, y, Math.cos(angle) * 15.5]}
          rotation-y={angle + Math.PI}
          layers={NO_REFLECTION}
        >
          <planeGeometry args={[2, 1]} />
          <meshBasicMaterial map={texture} alphaTest={0.5} />
        </mesh>
      ))}
    </group>
  )
}
