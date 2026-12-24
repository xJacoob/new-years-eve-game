import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import { MathUtils, type PerspectiveCamera, Vector3 } from 'three'
import { NO_REFLECTION } from './theme.ts'

export type ShotName = 'game' | 'hall' | 'close'

/** Ujęcia: skąd kamera patrzy, na co i jak szeroko. */
const SHOTS: Record<ShotName, { from: Vector3; at: Vector3; fov: number }> = {
  game: { from: new Vector3(0, 3, 7.2), at: new Vector3(0, 3.75, -6), fov: 42.5 },
  hall: { from: new Vector3(0, 7.6, 17.5), at: new Vector3(0, 4.1, -3), fov: 52 },
  close: { from: new Vector3(1.4, 2.6, -0.2), at: new Vector3(0, 2.1, -5.6), fov: 38 },
}

const WIDE = 16 / 9

/** Prowadzi kamerę płynnie do wybranego ujęcia. Nowe ujęcie w każdej chwili przerywa poprzednie. */
export function CameraRig({ shot }: { shot: ShotName }) {
  const camera = useThree((state) => state.camera) as PerspectiveCamera
  const at = useRef(new Vector3())
  const fov = useRef(0)

  useEffect(() => {
    camera.layers.enable(NO_REFLECTION)
  }, [camera])

  useFrame(({ clock, size }, delta) => {
    const target = SHOTS[shot]
    if (fov.current === 0) {
      camera.position.copy(target.from)
      at.current.copy(target.at)
      fov.current = target.fov
    }
    const step = 1 - Math.exp(-2.6 * Math.min(delta, 0.1))
    camera.position.lerp(target.from, step)
    at.current.lerp(target.at, step)
    fov.current += (target.fov - fov.current) * step

    // Na węższym oknie patrzymy szerzej, żeby skrajni gracze nie wypadli z obrazu.
    const aspect = size.width / size.height
    const half = Math.tan(MathUtils.degToRad(fov.current / 2)) * Math.max(1, WIDE / aspect)
    camera.fov = MathUtils.radToDeg(Math.atan(half)) * 2
    camera.updateProjectionMatrix()
    camera.lookAt(at.current)
    // Ledwo widoczne kołysanie, żeby obraz żył.
    camera.rotation.z += Math.sin(clock.elapsedTime * 0.25) * 0.002
  })
  return null
}
