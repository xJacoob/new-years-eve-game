import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import { MathUtils, type PerspectiveCamera } from 'three'
import type { Shot } from './shots.ts'
import { NO_REFLECTION } from './theme.ts'

const WIDE = 16 / 9

/** Wartość, która dogania cel łagodnie jak na sprężynie: rusza i zatrzymuje się miękko. */
class Follower {
  private value = NaN
  private speed = 0
  to(target: number, time: number, delta: number) {
    if (Number.isNaN(this.value)) return (this.value = target)
    const omega = 2 / time
    const x = omega * delta
    const decay = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x)
    const change = this.value - target
    const push = (this.speed + omega * change) * delta
    this.speed = (this.speed - omega * push) * decay
    return (this.value = target + (change + push) * decay)
  }
}

/**
 * Prowadzi kamerę do wybranego ujęcia. Nowe ujęcie w każdej chwili przerywa poprzednie.
 * Kierunek trzymamy jako kąty, a nie punkt, dzięki czemu kamera potrafi się obrócić do tyłu.
 */
export function CameraRig({ shot, shakeAt }: { shot: Shot; shakeAt: number }) {
  const camera = useThree((state) => state.camera) as PerspectiveCamera
  const parts = useRef(Array.from({ length: 6 }, () => new Follower()))

  useEffect(() => {
    camera.layers.enable(NO_REFLECTION)
    camera.rotation.order = 'YXZ' // najpierw obrót w bok, potem w górę i w dół
  }, [camera])

  useFrame(({ clock, size }, delta) => {
    const { fov, time, glide } = shot
    const way = glide ? Math.min(1, Math.max(0, (performance.now() - glide.since) / glide.ms)) : 0
    const from = shot.from.map((value, i) => value + ((glide?.from[i] ?? value) - value) * way) as Shot['from']
    const at = shot.at.map((value, i) => value + ((glide?.at[i] ?? value) - value) * way) as Shot['at']
    const [dx, dy, dz] = [at[0] - from[0], at[1] - from[1], at[2] - from[2]]
    // 0 to patrzenie na scenę, a okolice 180 stopni to publiczność. Bez skoku między -180 a 180.
    let yaw = Math.atan2(-dx, -dz)
    if (dz > 0 && yaw < 0) yaw += 2 * Math.PI
    const pitch = Math.atan2(dy, Math.hypot(dx, dz))

    const step = Math.min(delta, 0.05)
    const [x, y, z, turn, tilt, angle] = [...from, yaw, pitch, fov].map((target, i) =>
      parts.current[i]!.to(target, time, step),
    ) as [number, number, number, number, number, number]

    // Na węższym oknie patrzymy szerzej, żeby skrajni gracze nie wypadli z obrazu.
    const aspect = size.width / size.height
    const half = Math.tan(MathUtils.degToRad(angle / 2)) * Math.max(1, WIDE / aspect)
    camera.fov = MathUtils.radToDeg(Math.atan(half)) * 2
    camera.updateProjectionMatrix()

    const since = (performance.now() - shakeAt) / 1000
    const shake = since > 0 && since < 1 ? 0.09 * Math.exp(-5 * since) : 0
    const t = clock.elapsedTime
    camera.position.set(x + shake * Math.sin(since * 70), y + shake * Math.cos(since * 83), z)
    // Ledwo widoczne kołysanie, żeby obraz żył.
    camera.rotation.set(tilt, turn, Math.sin(t * 0.25) * 0.002)
  })
  return null
}
