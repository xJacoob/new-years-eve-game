import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import type { Group } from 'three'
import { seeded } from './canvas.ts'
import { COLORS, onArc } from './theme.ts'

const TINTS = [COLORS.gold, '#2b48d8', COLORS.white, '#c9d2f2', '#d98e1b']

/** Pęk balonów na sznurkach, przywiązany przy brzegu sceny. */
export function Balloons({ angle, radius, seed }: { angle: number; radius: number; seed: number }) {
  const group = useRef<Group>(null)
  const balloons = useMemo(() => {
    const random = seeded(seed)
    return Array.from({ length: 9 }, (_, i) => {
      const turn = i * 2.4 // złoty kąt: balony układają się równo, bez zderzeń
      const spread = 0.16 * Math.sqrt(i) + 0.06
      return {
        at: [Math.cos(turn) * spread * 1.9, 2.75 - i * 0.12 + random() * 0.12, Math.sin(turn) * spread * 0.5] as const,
        size: 0.27 + random() * 0.07,
        color: TINTS[i % TINTS.length]!,
      }
    })
  }, [seed])

  useFrame(({ clock }) => {
    group.current!.rotation.z = Math.sin(clock.elapsedTime * 0.6 + seed) * 0.035
    group.current!.rotation.x = Math.cos(clock.elapsedTime * 0.45 + seed) * 0.03
  })

  return (
    <group position={onArc(radius, angle)} rotation-y={-angle} scale={1.45}>
      <group ref={group}>
        {balloons.map(({ at, size, color }, i) => {
          const length = Math.hypot(...at)
          return (
            <group key={i}>
              <mesh position={at} scale={[size, size * 1.18, size]}>
                <sphereGeometry args={[1, 24, 18]} />
                <meshStandardMaterial color={color} roughness={0.18} metalness={0.25} envMapIntensity={1.4} />
              </mesh>
              {/* Sznurek od podłogi do balonu */}
              <mesh
                position={[at[0] / 2, at[1] / 2, at[2] / 2]}
                rotation={[Math.asin(at[2] / length), 0, -Math.asin(at[0] / length)]}
              >
                <cylinderGeometry args={[0.006, 0.006, length, 4]} />
                <meshBasicMaterial color="#d9c9a0" />
              </mesh>
            </group>
          )
        })}
      </group>
      <mesh position-y={0.1}>
        <boxGeometry args={[0.32, 0.2, 0.32]} />
        <meshStandardMaterial color={COLORS.gold} metalness={0.6} roughness={0.3} />
      </mesh>
    </group>
  )
}
