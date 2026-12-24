import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import { Color, type Group, MeshStandardMaterial } from 'three'
import { COLORS } from './theme.ts'

type Props = {
  color: string
  /** Muzyka gra: ludzik się buja. */
  dancing: boolean
  /** Przesuwa ruchy w czasie, żeby ludziki nie ruszały się jak jeden. */
  seed?: number
}

const BEAT = (Math.PI * 2 * 110) / 60 // 110 uderzeń na minutę

/** Ludzik z kul i kapsułek. Stoi w punkcie zero, przodem do kamery (w stronę +z). */
export function Dude({ color, dancing, seed = 0 }: Props) {
  const whole = useRef<Group>(null)
  const head = useRef<Group>(null)
  const eyes = useRef<Group>(null)
  const pupils = useRef<Group>(null)
  const arms = [useRef<Group>(null), useRef<Group>(null)]
  /** 0: stoi, 1: tańczy. Zmienia się płynnie, żeby ruch nie przeskakiwał. */
  const energy = useRef(0)

  const materials = useMemo(() => {
    const plain = (tint: string | Color, roughness = 0.55) =>
      new MeshStandardMaterial({ color: tint, roughness })
    return {
      suit: plain(color),
      skin: plain(new Color(color).lerp(new Color('#ffe9cf'), 0.62), 0.6),
      nose: plain(new Color(color).lerp(new Color('#ff9a7a'), 0.45), 0.5),
      white: plain('#ffffff', 0.25),
      dark: plain('#10131f', 0.35),
      mouth: plain('#6d1024', 0.6),
      tongue: plain('#ff7d8c', 0.6),
      gold: new MeshStandardMaterial({ color: COLORS.gold, roughness: 0.3, metalness: 0.5 }),
    }
  }, [color])

  useFrame(({ clock }, delta) => {
    const t = clock.elapsedTime + seed * 3.7
    energy.current += ((dancing ? 1 : 0) - energy.current) * Math.min(1, delta * 4)
    const e = energy.current
    const beat = clock.elapsedTime * BEAT
    const bounce = Math.abs(Math.sin(beat / 2))
    const sway = Math.sin(beat / 2 + seed)

    // Stojąc oddycha, w tańcu sprężynuje i się spłaszcza.
    const breath = Math.sin(t * 2) * 0.012
    const squash = 1 + breath * (1 - e) + (bounce - 0.5) * 0.1 * e
    whole.current!.scale.set(1 / Math.sqrt(squash), squash, 1 / Math.sqrt(squash))
    whole.current!.position.y = bounce * 0.07 * e
    whole.current!.rotation.z = sway * 0.09 * e
    whole.current!.position.x = sway * 0.06 * e

    head.current!.rotation.z = Math.sin(t * 0.9) * 0.05 * (1 - e) - sway * 0.16 * e
    head.current!.rotation.y = Math.sin(t * 0.5) * 0.22 * (1 - e * 0.6)
    head.current!.rotation.x = bounce * 0.1 * e

    // Mruga co kilka sekund, a wzrok od czasu do czasu ucieka w bok.
    eyes.current!.scale.y = (t * 0.31) % 1 > 0.965 ? 0.08 : 1
    pupils.current!.position.x = Math.sin(t * 0.7) > 0.55 ? 0.035 : Math.sin(t * 0.7) < -0.7 ? -0.035 : 0

    arms.forEach((arm, i) => {
      const side = i ? 1 : -1
      const wave = Math.sin(beat / 2 + i * Math.PI + seed)
      arm.current!.rotation.z = side * (0.42 + Math.sin(t * 1.3 + i) * 0.05 + e * (0.95 + wave * 0.45))
      arm.current!.rotation.x = -0.25 - e * 0.5
    })
  })

  const { suit, skin, nose, white, dark, mouth, tongue, gold } = materials
  return (
    <group ref={whole}>
      {[-0.17, 0.17].map((x) => (
        <group key={x} position-x={x}>
          <mesh material={dark} position-y={0.28}>
            <capsuleGeometry args={[0.1, 0.32, 4, 12]} />
          </mesh>
          <mesh material={dark} position={[0, 0.07, 0.07]} scale={[0.13, 0.09, 0.21]}>
            <sphereGeometry args={[1, 16, 12]} />
          </mesh>
        </group>
      ))}
      <mesh material={suit} position-y={0.92} scale={[1, 1, 0.86]}>
        <capsuleGeometry args={[0.37, 0.42, 8, 24]} />
      </mesh>
      {/* Gors koszuli i guziki */}
      <mesh material={white} position={[0, 1.08, 0.165]} scale={[0.19, 0.3, 0.17]}>
        <sphereGeometry args={[1, 20, 16]} />
      </mesh>
      {[0.98, 1.12].map((y) => (
        <mesh key={y} material={gold} position={[0, y, 0.335]}>
          <sphereGeometry args={[0.024, 10, 8]} />
        </mesh>
      ))}

      {arms.map((arm, i) => {
        const side = i ? 1 : -1
        return (
          <group key={side} ref={arm} position={[side * 0.33, 1.2, 0.02]}>
            <mesh material={suit} position-y={-0.24}>
              <capsuleGeometry args={[0.095, 0.34, 4, 12]} />
            </mesh>
            <mesh material={white} position-y={-0.52} scale={[1, 1.1, 0.8]}>
              <sphereGeometry args={[0.135, 16, 12]} />
            </mesh>
            <mesh material={white} position={[-side * 0.1, -0.46, 0.05]}>
              <sphereGeometry args={[0.055, 10, 8]} />
            </mesh>
          </group>
        )
      })}

      <group ref={head} position-y={1.42}>
        <group position-y={0.42}>
          <mesh material={skin} scale={[1.04, 0.98, 0.96]}>
            <sphereGeometry args={[0.46, 32, 24]} />
          </mesh>
          {[-1, 1].map((side) => (
            <mesh key={side} material={skin} position={[side * 0.47, -0.02, 0]} scale={[0.6, 1, 0.8]}>
              <sphereGeometry args={[0.12, 14, 10]} />
            </mesh>
          ))}

          <group ref={eyes} position={[0, 0.1, 0.385]}>
            {[-1, 1].map((side) => (
              // Jedno oko większe: od razu śmieszniej.
              <mesh key={side} material={white} position-x={side * 0.155} scale={[1, 1.12, 0.62]}>
                <sphereGeometry args={[side > 0 ? 0.165 : 0.145, 20, 16]} />
              </mesh>
            ))}
            <group ref={pupils}>
              <mesh material={dark} position={[-0.13, -0.01, 0.078]} scale={[1, 1, 0.45]}>
                <sphereGeometry args={[0.062, 14, 10]} />
              </mesh>
              <mesh material={dark} position={[0.13, 0.01, 0.09]} scale={[1, 1, 0.45]}>
                <sphereGeometry args={[0.07, 14, 10]} />
              </mesh>
            </group>
          </group>
          {[-1, 1].map((side) => (
            <mesh
              key={side}
              material={dark}
              position={[side * 0.19, side > 0 ? 0.325 : 0.3, 0.365]}
              rotation-z={Math.PI / 2 - side * 0.1}
            >
              <capsuleGeometry args={[0.024, 0.13, 4, 8]} />
            </mesh>
          ))}
          <mesh material={nose} position={[0, -0.03, 0.47]}>
            <sphereGeometry args={[0.088, 18, 14]} />
          </mesh>

          {/* Uśmiech: dolna połówka spłaszczonej kuli */}
          <group position={[0, -0.13, 0.355]} rotation-x={0.28}>
            <mesh material={mouth} scale={[0.2, 0.17, 0.09]}>
              <sphereGeometry args={[1, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} />
            </mesh>
            <mesh material={mouth} scale={[0.2, 0.09, 1]} rotation-x={-Math.PI / 2}>
              <circleGeometry args={[1, 24]} />
            </mesh>
            <mesh material={white} position={[0, -0.04, 0.07]}>
              <boxGeometry args={[0.17, 0.06, 0.04]} />
            </mesh>
            <mesh material={tongue} position={[0.01, -0.125, 0.045]} scale={[0.1, 0.045, 0.05]}>
              <sphereGeometry args={[1, 14, 10]} />
            </mesh>
          </group>

          <TopHat suit={suit} dark={dark} />
        </group>
      </group>
    </group>
  )
}

function TopHat({ suit, dark }: { suit: MeshStandardMaterial; dark: MeshStandardMaterial }) {
  return (
    <group position={[0.06, 0.38, -0.02]} rotation-z={-0.2}>
      <mesh material={dark}>
        <cylinderGeometry args={[0.4, 0.4, 0.035, 32]} />
      </mesh>
      <mesh material={dark} position-y={0.22}>
        <cylinderGeometry args={[0.285, 0.25, 0.42, 32]} />
      </mesh>
      <mesh material={suit} position-y={0.08}>
        <cylinderGeometry args={[0.263, 0.258, 0.1, 32]} />
      </mesh>
    </group>
  )
}
