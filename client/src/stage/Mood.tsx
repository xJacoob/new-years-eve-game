import { useFrame, useThree } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import { type Group, Object3D, type ShaderMaterial, type SpotLight } from 'three'
import { BeamMaterial } from './Hall.tsx'
import type { deskPlace } from './layout.ts'
import { NO_REFLECTION } from './theme.ts'

const DARK = 0.2

/**
 * Nastrój przy zgłoszeniu: sala ciemnieje, a na gracza pada reflektor. Ciemność to po prostu
 * krótszy czas naświetlania całego obrazu, więc nic nie kosztuje.
 */
export function Mood({ target }: { target: ReturnType<typeof deskPlace> | null }) {
  const gl = useThree((state) => state.gl)
  const light = useRef<SpotLight>(null)
  const beam = useRef<Group>(null)
  const aim = useMemo(() => new Object3D(), [])
  const amount = useRef(0)

  useFrame((_, delta) => {
    amount.current += ((target ? 1 : 0) - amount.current) * Math.min(1, delta * 6)
    const on = amount.current
    gl.toneMappingExposure = 1 + (DARK - 1) * on
    if (target) {
      const [x, , z] = target.position
      light.current!.position.set(x * 0.8, 9, z + 5)
      aim.position.set(x, 1.7, z - 0.8)
      beam.current!.position.set(x, 0, z - 0.7)
    }
    // Reflektor nadrabia ciemność: gracz ma być jasny jak zwykle, albo jaśniejszy.
    light.current!.intensity = 17 * on
    beam.current!.visible = on > 0.02
    ;((beam.current!.children[0] as unknown as { material: ShaderMaterial }).material.uniforms.strength!.value as number) = 1.6 * on
  })

  return (
    <group>
      <primitive object={aim} />
      <spotLight ref={light} target={aim} angle={0.17} penumbra={0.5} decay={0} intensity={0} color="#fff1d6" />
      <group ref={beam} visible={false}>
        <mesh position-y={4.6} layers={NO_REFLECTION}>
          <cylinderGeometry args={[0.25, 1.35, 9.2, 40, 1, true]} />
          <BeamMaterial color="#ffe9c0" />
        </mesh>
      </group>
    </group>
  )
}
