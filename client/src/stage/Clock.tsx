import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import type { Group } from 'three'
import { font, paint, toTexture } from './canvas.ts'
import { Glow } from './Glow.tsx'
import { COLORS } from './theme.ts'

const RADIUS = 0.95

const BULBS = Array.from({ length: 24 }, (_, i) => {
  const angle = (i / 24) * Math.PI * 2
  return {
    at: [Math.sin(angle) * (RADIUS + 0.09), Math.cos(angle) * (RADIUS + 0.09), 0.14] as [number, number, number],
    size: 0.26,
    phase: angle * 2,
  }
})

/** Zegar nad ekranem. `progress` od 0 do 1 przesuwa go od 23:00 do północy. */
export function Clock({ progress }: { progress: number }) {
  const face = useMemo(() => toTexture(paint(512, 512, drawFace)), [])
  const minutes = useRef<Group>(null)
  const hours = useRef<Group>(null)

  useFrame((_, delta) => {
    const turn = minutes.current!
    const target = -progress * Math.PI * 2
    turn.rotation.z += (target - turn.rotation.z) * Math.min(1, delta * 2)
    // Mała wskazówka idzie razem z dużą: od jedenastej do dwunastej.
    hours.current!.rotation.z = Math.PI / 6 + turn.rotation.z / 12
  })

  return (
    <group>
      <mesh rotation-x={Math.PI / 2}>
        <cylinderGeometry args={[RADIUS + 0.18, RADIUS + 0.18, 0.2, 64]} />
        <meshStandardMaterial color="#8a5a16" metalness={0.7} roughness={0.35} />
      </mesh>
      <mesh position-z={0.11}>
        <circleGeometry args={[RADIUS, 64]} />
        <meshBasicMaterial map={face} />
      </mesh>
      <group ref={hours} position-z={0.14}>
        <Hand length={0.46} width={0.085} />
      </group>
      <group ref={minutes} position-z={0.17}>
        <Hand length={0.72} width={0.055} />
      </group>
      <Glow points={BULBS} />
    </group>
  )
}

function Hand({ length, width }: { length: number; width: number }) {
  return (
    <mesh position-y={length / 2 - 0.08}>
      <boxGeometry args={[width, length + 0.08, 0.02]} />
      <meshBasicMaterial color={COLORS.night} />
    </mesh>
  )
}

function drawFace(ctx: CanvasRenderingContext2D, size: number) {
  const c = size / 2
  ctx.fillStyle = COLORS.white
  ctx.fillRect(0, 0, size, size)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = font(92)
  for (let hour = 1; hour <= 12; hour++) {
    const angle = (hour / 12) * Math.PI * 2
    ctx.fillStyle = hour === 12 ? '#c0181b' : COLORS.night
    ctx.fillText(String(hour), c + Math.sin(angle) * c * 0.77, c - Math.cos(angle) * c * 0.77 + 6)
  }
}
