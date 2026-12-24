import { useFrame } from '@react-three/fiber'
import { useMemo } from 'react'
import { glowGeometry, glowMaterial } from './glowMaterial.ts'
import { COLORS } from './theme.ts'

type Props = { points: Parameters<typeof glowGeometry>[0]; color?: string }

/** Zestaw żarówek rysowany jednym poleceniem. `points` musi być stałe (poza komponentem lub useMemo). */
export function Glow({ points, color = COLORS.bulb }: Props) {
  const geometry = useMemo(() => glowGeometry(points), [points])
  const { material, fit } = useMemo(() => glowMaterial(color), [color])
  useFrame(({ clock }) => {
    material.uniforms.time!.value = clock.elapsedTime
  })
  return <points geometry={geometry} material={material} onBeforeRender={fit} />
}
