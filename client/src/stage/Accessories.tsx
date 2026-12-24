import type { ThreeElements } from '@react-three/fiber'
import { useMemo } from 'react'
import { ExtrudeGeometry, type Material, Shape } from 'three'
import { font, paint, toTexture } from './canvas.ts'
import type { Look } from './looks.ts'

// Dodatki i fryzury. Punkt zero to środek głowy, a głowa ma promień ok. 0,46.

/** Wspólne materiały ludzika. Dodatki biorą je stąd, więc razem z nim szarzeją. */
export type Paints = Record<'suit' | 'dark' | 'white' | 'gold' | 'hair' | 'party', Material>

type BallProps = Omit<ThreeElements['mesh'], 'args'> & { radius?: number }
export const Ball = ({ radius = 1, ...props }: BallProps) => (
  <mesh {...props}>
    <sphereGeometry args={[radius, 20, 14]} />
  </mesh>
)

/** Środek dodatku względem środka głowy. Wokół niego dodatek się obraca. */
export const GEAR_CENTER: Record<Look['accessory'], [number, number, number]> = {
  cylinder: [0.06, 0.5, 0],
  czapeczka: [-0.08, 0.5, 0],
  melonik: [0, 0.42, 0],
  'okulary 2027': [0, 0.15, 0.5],
  gwiazdki: [0, 0.1, 0.5],
  słuchawki: [0, 0.1, 0],
  mucha: [0, -0.42, 0.4],
  kokarda: [0.2, 0.46, 0.14],
  boa: [0, -0.47, 0.02],
}

/** Dodatek ustawiony tak, że punkt zero to jego środek. */
export function Accessory({ kind, paints }: { kind: Look['accessory']; paints: Paints }) {
  const [x, y, z] = GEAR_CENTER[kind]
  return (
    <group position={[-x, -y, -z]}>
      <Shape3d kind={kind} paints={paints} />
    </group>
  )
}

function Shape3d({ kind, paints }: { kind: Look['accessory']; paints: Paints }) {
  switch (kind) {
    case 'cylinder':
      return <TopHat {...paints} />
    case 'czapeczka':
      return <PartyHat {...paints} />
    case 'melonik':
      return <Bowler {...paints} />
    case 'okulary 2027':
      return <YearGlasses {...paints} />
    case 'gwiazdki':
      return <StarGlasses {...paints} />
    case 'słuchawki':
      return <Headphones {...paints} />
    case 'mucha':
      return <BowTie {...paints} />
    case 'kokarda':
      return <Ribbon {...paints} />
    case 'boa':
      return <Boa {...paints} />
  }
}

function TopHat({ suit, dark }: Paints) {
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

function PartyHat({ party, white, gold }: Paints) {
  return (
    <group position={[-0.08, 0.36, -0.02]} rotation-z={0.24}>
      <mesh material={party} position-y={0.21}>
        <coneGeometry args={[0.27, 0.48, 28]} />
      </mesh>
      {[0.08, 0.22].map((y) => (
        <mesh key={y} material={gold} position-y={y} rotation-x={Math.PI / 2}>
          <torusGeometry args={[0.27 * (1 - (y + 0.03) / 0.48) + 0.008, 0.02, 8, 28]} />
        </mesh>
      ))}
      <Ball material={white} position-y={0.46} radius={0.08} />
    </group>
  )
}

function Bowler({ suit, dark }: Paints) {
  return (
    <group>
      <group position={[0, 0.34, -0.02]} rotation-z={0.12}>
        <mesh material={dark} scale={[1, 0.92, 1]}>
          <sphereGeometry args={[0.34, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2]} />
        </mesh>
        <mesh material={dark} position-y={0.01}>
          <cylinderGeometry args={[0.45, 0.45, 0.04, 32]} />
        </mesh>
        <mesh material={suit} position-y={0.07}>
          <cylinderGeometry args={[0.342, 0.35, 0.09, 32]} />
        </mesh>
      </group>
    </group>
  )
}

/** Dodatki noszone na czubku głowy, czyli tam, gdzie korona. */
export const HATS: Look['accessory'][] = ['cylinder', 'czapeczka', 'melonik']

/** Korona zwycięzcy. */
export function Crown() {
  return (
    <group rotation-x={-0.06}>
      <mesh position-y={0.09}>
        <cylinderGeometry args={[0.35, 0.33, 0.18, 28, 1, true]} />
        <meshStandardMaterial color="#ffc53d" metalness={0.75} roughness={0.22} side={2} envMapIntensity={2.4} />
      </mesh>
      {Array.from({ length: 7 }, (_, i) => {
        const angle = (i / 7) * Math.PI * 2
        return (
          <group key={i} rotation-y={angle}>
            <mesh position={[0, 0.28, 0.34]} scale={[1, 1, 0.4]}>
              <coneGeometry args={[0.13, 0.26, 4]} />
              <meshStandardMaterial color="#ffc53d" metalness={0.75} roughness={0.22} envMapIntensity={2.4} />
            </mesh>
            <mesh position={[0, 0.43, 0.34]}>
              <sphereGeometry args={[0.045, 12, 8]} />
              <meshStandardMaterial color="#fff3d0" roughness={0.2} />
            </mesh>
            <mesh position={[0, 0.09, 0.345]}>
              <sphereGeometry args={[0.045, 10, 8]} />
              <meshStandardMaterial color={i % 2 ? '#e5383b' : '#2b7fd6'} roughness={0.15} />
            </mesh>
          </group>
        )
      })}
    </group>
  )
}

/** Sumiaste wąsy. Osobno, bo zostają na twarzy, gdy melonik odlatuje. */
export function Moustache({ material }: { material: Material }) {
  return (
    <group>
      {[-1, 1].map((side) => (
        <group key={side} position={[side * 0.1, -0.135, 0.46]} rotation-z={side * 0.32}>
          <mesh material={material} rotation-z={Math.PI / 2}>
            <capsuleGeometry args={[0.052, 0.13, 4, 12]} />
          </mesh>
          <Ball material={material} position={[side * 0.12, 0.025, -0.02]} radius={0.036} />
        </group>
      ))}
    </group>
  )
}

const EYES = [-0.155, 0.155]

function YearGlasses({ gold }: Paints) {
  const year = useMemo(
    () =>
      toTexture(
        paint(512, 192, (ctx, w, h) => {
          ctx.font = font(210, 900)
          ctx.textAlign = 'center'
          ctx.textBaseline = 'middle'
          ctx.lineJoin = 'round'
          ctx.lineWidth = 26
          ctx.strokeStyle = '#8a4b00'
          ctx.strokeText('2027', w / 2, h / 2 + 8, w - 40)
          ctx.fillStyle = '#ffd34d'
          ctx.fillText('2027', w / 2, h / 2 + 8, w - 40)
        }),
      ),
    [],
  )
  return (
    <group position={[0, 0.1, 0.49]}>
      {EYES.map((x) => (
        <mesh key={x} material={gold} position-x={x}>
          <torusGeometry args={[0.165, 0.024, 8, 32]} />
        </mesh>
      ))}
      <mesh position={[0, 0.27, 0.02]} rotation-x={-0.12}>
        <planeGeometry args={[0.72, 0.27]} />
        <meshBasicMaterial map={year} alphaTest={0.4} />
      </mesh>
    </group>
  )
}

function StarGlasses({ gold, dark }: Paints) {
  const [frame, lens] = useMemo(
    () => [0.27, 0.2].map((size) => new ExtrudeGeometry(star(size), { depth: 0.02, bevelEnabled: false })),
    [],
  )
  return (
    <group position={[0, 0.1, 0.49]}>
      {EYES.map((x) => (
        <group key={x} position-x={x * 1.25} rotation-z={x}>
          <mesh geometry={frame} material={gold} />
          <mesh geometry={lens} material={dark} position-z={0.012} />
        </group>
      ))}
    </group>
  )
}

function star(size: number) {
  const shape = new Shape()
  for (let i = 0; i < 10; i++) {
    const radius = i % 2 ? size * 0.55 : size
    const angle = Math.PI / 2 + (i / 10) * Math.PI * 2
    const point = [Math.cos(angle) * radius, Math.sin(angle) * radius] as const
    if (i === 0) shape.moveTo(...point)
    else shape.lineTo(...point)
  }
  return shape
}

function Headphones({ dark, gold }: Paints) {
  return (
    <group>
      <mesh material={dark} rotation-z={0} position-y={0.02}>
        <torusGeometry args={[0.52, 0.035, 8, 32, Math.PI]} />
      </mesh>
      {[-1, 1].map((side) => (
        <group key={side} position={[side * 0.51, -0.02, 0]} rotation-z={Math.PI / 2}>
          <mesh material={dark}>
            <cylinderGeometry args={[0.17, 0.17, 0.12, 24]} />
          </mesh>
          <mesh material={gold}>
            <cylinderGeometry args={[0.1, 0.1, 0.15, 20]} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

/** Dwa stożki i węzeł. Ten sam kształt służy za muchę i za kokardę. */
function Bow({ material, knot }: { material: Material; knot: Material }) {
  return (
    <group>
      {[-1, 1].map((side) => (
        <mesh key={side} material={material} position-x={side * 0.19} rotation-z={(side * Math.PI) / 2} scale={[1, 1, 0.55]}>
          <coneGeometry args={[0.19, 0.34, 20]} />
        </mesh>
      ))}
      <Ball material={knot} radius={0.085} />
    </group>
  )
}

const BowTie = ({ party, gold }: Paints) => (
  <group position={[0, -0.42, 0.4]} scale={0.95}>
    <Bow material={party} knot={gold} />
  </group>
)

const Ribbon = ({ party, white }: Paints) => (
  <group position={[0.2, 0.46, 0.14]} rotation-z={-0.35} scale={1.05}>
    <Bow material={party} knot={white} />
  </group>
)

function Boa({ party, gold, white }: Paints) {
  const materials = [party, gold, white]
  return (
    <group position={[0, -0.47, 0.02]}>
      {Array.from({ length: 15 }, (_, i) => {
        const angle = (i / 15) * Math.PI * 2
        return (
          <Ball
            key={i}
            material={materials[i % 3]}
            position={[Math.sin(angle) * 0.4, Math.sin(i * 2.3) * 0.03, Math.cos(angle) * 0.36]}
            radius={0.115}
          />
        )
      })}
    </group>
  )
}

export function Hair({ style, material }: { style: NonNullable<Look['hair']>['style']; material: Material }) {
  if (style === 'spikes') {
    return (
      <group position-y={0.36}>
        {[-0.24, -0.12, 0, 0.12, 0.24].map((x, i) => (
          <mesh key={x} material={material} position={[x, 0.12 - Math.abs(x) * 0.35, -0.02]} rotation-z={-x * 2.2 + (i % 2) * 0.15}>
            <coneGeometry args={[0.11, 0.32, 10]} />
          </mesh>
        ))}
      </group>
    )
  }
  if (style === 'curls') {
    return (
      <group>
        {Array.from({ length: 11 }, (_, i) => {
          const angle = ((i - 5) / 5) * 1.25
          return (
            <Ball
              key={i}
              material={material}
              position={[Math.sin(angle) * 0.42, Math.cos(angle) * 0.42 + 0.03, i % 2 ? 0.12 : -0.08]}
              radius={0.145}
            />
          )
        })}
      </group>
    )
  }
  return (
    <group>
      <mesh material={material} position={[0, 0.045, -0.045]} rotation-x={-0.35}>
        <sphereGeometry args={[0.485, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2.15]} />
      </mesh>
      <Ball material={material} position={[-0.08, 0.6, -0.12]} radius={0.17} />
    </group>
  )
}
