import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import { BackSide, Vector3 } from 'three'
import { paint, seeded, toTexture } from './canvas.ts'
import { createFireworks } from './fireworks.ts'
import { NO_REFLECTION, type Quality } from './theme.ts'

const COLORS = ['#ffd36b', '#ff5d73', '#6db8ff', '#8dffb0', '#ff8ae0', '#fff3d0']

/** Środki okien w sali. Wybuch ustawiamy na przedłużeniu linii od kamery przez okno. */
const WINDOWS = [
  [6.4, 6.2, -5.1],
  [-6.4, 6.2, -5.1],
  [6.4, 6.8, -5.1],
  [-6.4, 6.8, -5.1],
  [10.8, 7.8, -1.8],
  [-10.8, 7.8, -1.8],
].map((at) => new Vector3(...at))

/** Noc za oknami: niebo, miasto i fajerwerki. `grand`: wielki pokaz o północy. */
export function Sky({ quality, grand }: { quality: Quality; grand: boolean }) {
  const texture = useMemo(() => toTexture(paint(4096, 1024, drawSky)), [])
  const sky = useMemo(() => createFireworks(24, quality === 'high' ? 110 : 50), [quality])
  const wait = useRef(0)

  useFrame((state, delta) => {
    sky.update(delta, state.gl)
    if (sky.sinceLast() < wait.current) return
    wait.current = grand ? 0.03 + Math.random() * 0.1 : 0.15 + Math.random() * 0.55
    const window = WINDOWS[Math.floor(Math.random() * WINDOWS.length)]!
    const at = window.clone()
    at.x += (Math.random() - 0.5) * 1.2
    at.y += (Math.random() - 0.5) * 1.6
    at.sub(state.camera.position).multiplyScalar(1.7 + Math.random() * 0.4).add(state.camera.position)
    sky.launch({
      at: at.toArray(),
      color: COLORS[Math.floor(Math.random() * COLORS.length)]!,
      power: (3.5 + Math.random() * 2.5) * (grand ? 1.35 : 1),
    })
  })

  return (
    <group>
      <mesh position-y={12} layers={NO_REFLECTION}>
        <cylinderGeometry args={[46, 46, 44, 48, 1, true]} />
        <meshBasicMaterial map={texture} side={BackSide} />
      </mesh>
      <primitive object={sky.points} layers={NO_REFLECTION} />
    </group>
  )
}

function drawSky(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const night = ctx.createLinearGradient(0, 0, 0, h)
  night.addColorStop(0, '#04071c')
  night.addColorStop(0.55, '#101d5e')
  night.addColorStop(0.75, '#3a2f7d')
  ctx.fillStyle = night
  ctx.fillRect(0, 0, w, h)
  const random = seeded(11)
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = `rgba(255, 248, 231, ${0.3 + random() * 0.7})`
    const size = random() > 0.92 ? 5 : 2.5
    ctx.fillRect(random() * w, random() * h * 0.62, size, size)
  }
  // Miasto na horyzoncie.
  for (let x = 0; x < w; ) {
    const width = 40 + random() * 70
    const height = 50 + random() * 130
    const top = h * 0.72 - height
    ctx.fillStyle = '#080c28'
    ctx.fillRect(x, top, width, h)
    ctx.fillStyle = '#ffcf7a'
    for (let wx = x + 8; wx < x + width - 10; wx += 14) {
      for (let wy = top + 12; wy < h * 0.8; wy += 18) if (random() > 0.62) ctx.fillRect(wx, wy, 6, 8)
    }
    x += width
  }
}
