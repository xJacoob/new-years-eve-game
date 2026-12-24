import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import {
  AdditiveBlending,
  BackSide,
  Color,
  DoubleSide,
  type Group,
  Path,
  RepeatWrapping,
  Shape,
  ShapeGeometry,
} from 'three'
import { paint, seeded, toTexture } from './canvas.ts'
import { arcBlock, arch, archFrame, curvedPlane } from './geometry.ts'
import { Glow } from './Glow.tsx'
import { STAND } from './layout.ts'
import { COLORS, NO_REFLECTION, onArc, STAGE_RADIUS, WALL_RADIUS } from './theme.ts'

const WOOD_TOP = 3.5
const CEILING = 13
/** Do tego kąta za sceną stoi drewniana ściana. */
const WALL_ANGLE = 1.12
/** Od tego kąta zaczynają się okna, w środku wisi ekran. */
const WINDOW_ANGLE = 0.68

/** Sala: ściany, okna, kopuła, stopnie sceny i trybuny. Światło na ścianach jest namalowane. */
export function Hall() {
  return (
    <group>
      <StageSteps />
      <BackWall />
      {[-1, 1].map((side) => (
        <SideWall key={side} side={side as 1 | -1} />
      ))}
      <Dome />
      <Stands />
      <BulbRings />
      <Spotlights />
    </group>
  )
}

function StageSteps() {
  return (
    <group>
      {[0, 1, 2].map((step) => {
        const radius = STAGE_RADIUS + 0.02 + step * 0.45
        const top = -0.02 - step * 0.2
        return (
          <group key={step}>
            <mesh position-y={top - 0.1}>
              <cylinderGeometry args={[radius, radius, 0.2, 96]} />
              <meshBasicMaterial color={step % 2 ? '#0c1338' : '#121b4e'} />
            </mesh>
            <mesh position-y={top} rotation-x={Math.PI / 2}>
              <torusGeometry args={[radius, 0.022, 6, 128]} />
              <meshBasicMaterial color={COLORS.bulb} />
            </mesh>
          </group>
        )
      })}
      <mesh position-y={-0.63} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[21, 64]} />
        <meshBasicMaterial color="#060a22" />
      </mesh>
    </group>
  )
}

const STRIPS = 14

function BackWall() {
  const wood = useMemo(() => {
    const texture = toTexture(paint(512, 512, drawWoodPanel))
    texture.wrapS = RepeatWrapping
    texture.repeat.x = STRIPS
    return texture
  }, [])
  const upper = useMemo(() => toTexture(paint(64, 512, drawUpperWall)), [])
  const wall = useMemo(() => curvedPlane(WALL_RADIUS, WALL_ANGLE, -0.6, WOOD_TOP), [])
  const behindScreen = useMemo(
    () => curvedPlane(WALL_RADIUS, WINDOW_ANGLE + 0.01, WOOD_TOP, CEILING),
    [],
  )
  // Płaski panel z oknem między ekranem a końcem ściany.
  const half = (WALL_ANGLE - WINDOW_ANGLE) / 2
  const width = 2 * WALL_RADIUS * Math.sin(half)
  return (
    <group>
      <mesh geometry={wall}>
        <meshBasicMaterial map={wood} />
      </mesh>
      <mesh geometry={behindScreen}>
        <meshBasicMaterial map={upper} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} rotation-z={Math.PI / 2 - WALL_ANGLE} position-y={WOOD_TOP}>
        <torusGeometry args={[WALL_RADIUS - 0.26, 0.05, 8, 96, 2 * WALL_ANGLE]} />
        <meshBasicMaterial color={COLORS.gold} />
      </mesh>
      {[-1, 1].map((side) => {
        const angle = side * (WINDOW_ANGLE + half)
        return (
          <group
            key={side}
            position={onArc(WALL_RADIUS * Math.cos(half), angle)}
            rotation-y={-angle}
          >
            <WindowWall width={width} bottom={WOOD_TOP} windows={[0]} size={[1.95, 4.1, 3.95]} />
          </group>
        )
      })}
    </group>
  )
}

/** Ściana boczna z dwoma dużymi oknami, widoczna w szerokim ujęciu. */
function SideWall({ side }: { side: 1 | -1 }) {
  const [x1, , z1] = onArc(WALL_RADIUS, WALL_ANGLE)
  const [x2, z2] = [19.2, 3]
  const width = Math.hypot(x2 - x1, z2 - z1)
  const turn = Math.atan2(z2 - z1, x2 - x1)
  return (
    <group
      position={[(side * (x1 + x2)) / 2, 0, (z1 + z2) / 2]}
      rotation-y={side === 1 ? -turn : turn}
    >
      <WindowWall width={width} bottom={-0.7} windows={[-3, 3]} size={[3, 7.2, 3]} />
    </group>
  )
}

/** Ściana z prawdziwymi otworami. Za nimi widać niebo i fajerwerki. */
function WindowWall(props: {
  width: number
  bottom: number
  windows: number[]
  /** Szerokość, wysokość i wysokość dolnej krawędzi okna. */
  size: [number, number, number]
}) {
  const { width, bottom, windows, size } = props
  const wall = useMemo(() => {
    const shape = new Shape()
    shape.moveTo(-width / 2, bottom).lineTo(width / 2, bottom)
    shape.lineTo(width / 2, CEILING).lineTo(-width / 2, CEILING).lineTo(-width / 2, bottom)
    for (const x of windows) {
      const hole = arch(...size, new Path())
      // Otwór przesuwamy w bok, przepisując jego punkty.
      const moved = new Shape(hole.getPoints(24).map((point) => point.setX(point.x + x)))
      shape.holes.push(moved)
    }
    const geometry = new ShapeGeometry(shape)
    // Obrazek ma objąć całą ścianę, a nie powtarzać się co metr.
    const uv = geometry.attributes.uv!
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, uv.getX(i) / width + 0.5, (uv.getY(i) - bottom) / (CEILING - bottom))
    }
    return geometry
  }, [width, bottom, windows.join(), size.join()])
  const [w, h, y] = size
  const paintwork = useMemo(
    () =>
      toTexture(
        paint(512, 512, (ctx, across, up) => {
          drawUpperWall(ctx, across, up)
          // Poświata od świecących ram okien.
          const scale = up / (CEILING - bottom)
          for (const x of windows) {
            ctx.save()
            ctx.translate(((x + width / 2) / width) * across, up - (y + h * 0.5 - bottom) * scale)
            ctx.scale((w * 1.35 * across) / width, h * 1.05 * scale)
            const halo = ctx.createRadialGradient(0, 0, 0.3, 0, 0, 1)
            halo.addColorStop(0, 'rgba(255, 176, 88, 0.55)')
            halo.addColorStop(1, 'rgba(255, 150, 70, 0)')
            ctx.fillStyle = halo
            ctx.fillRect(-1, -1, 2, 2)
            ctx.restore()
          }
        }),
      ),
    [width, bottom, windows.join(), size.join()],
  )
  const inner = useMemo(() => archFrame(w, h, y, 0.07), [w, h, y])
  const outer = useMemo(() => archFrame(w + 0.44, h + 0.44, y - 0.22, 0.05), [w, h, y])

  return (
    <group>
      <mesh geometry={wall}>
        <meshBasicMaterial map={paintwork} />
      </mesh>
      {windows.map((x) => (
        <group key={x} position-x={x}>
          <mesh geometry={inner}>
            <meshBasicMaterial color={COLORS.bulb} />
          </mesh>
          <mesh geometry={outer}>
            <meshBasicMaterial color={COLORS.gold} />
          </mesh>
          {/* Szprosy */}
          <mesh position={[0, y + h / 2, 0.02]}>
            <boxGeometry args={[0.05, h, 0.04]} />
            <meshBasicMaterial color="#3a2a16" />
          </mesh>
          {[0.33, 0.66].map((at) => (
            <mesh key={at} position={[0, y + h * at, 0.02]}>
              <boxGeometry args={[w, 0.05, 0.04]} />
              <meshBasicMaterial color="#3a2a16" />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  )
}

function Dome() {
  const texture = useMemo(() => toTexture(paint(2048, 512, drawDome)), [])
  return (
    <group>
      <mesh position={[0, CEILING - 0.2, 2]} scale={[1, 0.42, 1]}>
        <sphereGeometry args={[21, 48, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshBasicMaterial map={texture} side={BackSide} />
      </mesh>
      {/* Ściana za trybunami */}
      <mesh position-y={CEILING / 2 - 0.4}>
        <cylinderGeometry args={[19.4, 19.4, CEILING + 0.8, 64, 1, true, -1.45, 2.9]} />
        <meshBasicMaterial color="#080e30" side={BackSide} />
      </mesh>
    </group>
  )
}

/** Trybuny: same stopnie. Ludzi rysuje Crowd.tsx. */
function Stands() {
  const tiers = useMemo(
    () =>
      Array.from({ length: STAND.tiers }, (_, i) => {
        const inner = STAND.radius(i)
        return {
          block: arcBlock(inner, 19.4, STAND.rise, -STAND.angle, STAND.angle),
          edge: arcBlock(inner - 0.03, inner + 0.02, 0.05, -STAND.angle, STAND.angle),
          y: STAND.top(i) - STAND.rise,
        }
      }),
    [],
  )
  return (
    <group>
      {tiers.map(({ block, edge, y }, i) => (
        <group key={y} position-y={y}>
          <mesh geometry={block}>
            <meshBasicMaterial color={new Color('#0a1036').lerp(new Color('#141d55'), i / STAND.tiers)} />
          </mesh>
          <mesh geometry={edge} position-y={STAND.rise - 0.04}>
            <meshBasicMaterial color="#3d5be0" />
          </mesh>
        </group>
      ))}
    </group>
  )
}

const RINGS = [
  { radius: 4.3, y: 9.3, bulbs: 84 },
  { radius: 3.1, y: 9.9, bulbs: 60 },
  { radius: 2, y: 10.5, bulbs: 40 },
].map((ring) => ({
  ...ring,
  points: Array.from({ length: ring.bulbs }, (_, i) => {
    const angle = (i / ring.bulbs) * Math.PI * 2
    return {
      at: [Math.sin(angle) * (ring.radius + 0.1), 0, Math.cos(angle) * (ring.radius + 0.1)] as [number, number, number],
      size: 0.42,
      phase: angle * 6,
    }
  }),
}))

/** Trzy kręgi żarówek nad sceną. */
function BulbRings() {
  return (
    <group position-z={-0.6}>
      {RINGS.map(({ radius, y, points }) => (
        <group key={radius} position-y={y}>
          <mesh>
            <cylinderGeometry args={[radius, radius, 0.42, 96, 1, true]} />
            <meshBasicMaterial color="#5a3417" side={DoubleSide} />
          </mesh>
          {[-0.21, 0.21].map((edge) => (
            <mesh key={edge} position-y={edge} rotation-x={Math.PI / 2}>
              <torusGeometry args={[radius, 0.035, 6, 96]} />
              <meshBasicMaterial color={COLORS.gold} />
            </mesh>
          ))}
          <Glow points={points} />
        </group>
      ))}
    </group>
  )
}

const BEAMS = [-0.95, -0.55, -0.2, 0.2, 0.55, 0.95].map((angle, i) => ({
  angle,
  color: i % 2 ? '#6f8cff' : '#ffd48a',
}))

/** Reflektory ze smugami światła. Smugi to stożki, które tylko dodają jasności. */
function Spotlights() {
  const group = useRef<Group>(null)
  useFrame(({ clock }) => {
    group.current!.children.forEach((lamp, i) => {
      const beam = lamp.children[0]!
      beam.rotation.z = Math.sin(clock.elapsedTime * 0.22 + i * 1.7) * 0.22
      beam.rotation.x = -0.5 + Math.sin(clock.elapsedTime * 0.17 + i) * 0.1
    })
  })
  return (
    <group ref={group}>
      {BEAMS.map(({ angle, color }) => (
        <group key={angle} position={onArc(7.4, angle, 10.4)} rotation-y={-angle}>
          <group>
            {/* Obrót wokół lampy, więc stożek zaczyna się w punkcie zero i idzie w dół. */}
            <mesh position-y={-5.4} layers={NO_REFLECTION}>
              <cylinderGeometry args={[0.1, 1.5, 10.6, 32, 1, true]} />
              <BeamMaterial color={color} />
            </mesh>
            <mesh>
              <cylinderGeometry args={[0.16, 0.24, 0.5, 16]} />
              <meshBasicMaterial color="#05070f" />
            </mesh>
          </group>
        </group>
      ))}
    </group>
  )
}

/** Smuga światła na stożku. Siłę można zmieniać w `uniforms.strength`. */
export function BeamMaterial({ color }: { color: string }) {
  const uniforms = useMemo(
    () => ({ color: { value: new Color(color) }, strength: { value: 0.22 } }),
    [color],
  )
  return (
    <shaderMaterial
      transparent
      depthWrite={false}
      blending={AdditiveBlending}
      side={DoubleSide}
      uniforms={uniforms}
      vertexShader={BEAM_VERTEX}
      fragmentShader={BEAM_FRAGMENT}
    />
  )
}

const BEAM_VERTEX = /* glsl */ `
  varying float along;
  varying float facing;
  void main() {
    along = uv.y;
    vec4 view = modelViewMatrix * vec4(position, 1.0);
    facing = abs(dot(normalize(normalMatrix * normal), normalize(-view.xyz)));
    gl_Position = projectionMatrix * view;
  }`

const BEAM_FRAGMENT = /* glsl */ `
  uniform vec3 color;
  uniform float strength;
  varying float along;
  varying float facing;
  void main() {
    // Jasno przy lampie, a na brzegach stożka miękko do zera.
    gl_FragColor = vec4(color, pow(facing, 2.5) * pow(along, 1.6) * strength);
  }`

function drawWoodPanel(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.fillStyle = COLORS.wood
  ctx.fillRect(0, 0, w, h)
  const random = seeded(3)
  // Pionowe lamelki z ciemną szczeliną.
  const slats = 12
  for (let i = 0; i < slats; i++) {
    const x = (i / slats) * w
    ctx.fillStyle = `rgba(${random() > 0.5 ? '230, 130, 80' : '20, 5, 0'}, ${0.05 + random() * 0.12})`
    ctx.fillRect(x, 0, w / slats, h)
    ctx.fillStyle = 'rgba(15, 5, 2, 0.7)'
    ctx.fillRect(x, 0, 6, h)
  }
  // Światło listwy, która stoi na środku panelu.
  const glow = ctx.createLinearGradient(0, 0, w, 0)
  glow.addColorStop(0, 'rgba(255, 160, 90, 0)')
  glow.addColorStop(0.35, 'rgba(255, 160, 90, 0.12)')
  glow.addColorStop(0.5, 'rgba(255, 190, 120, 0.7)')
  glow.addColorStop(0.65, 'rgba(255, 160, 90, 0.12)')
  glow.addColorStop(1, 'rgba(255, 160, 90, 0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, w, h)
  // Góra jaśniejsza, dół ginie w cieniu.
  const shade = ctx.createLinearGradient(0, 0, 0, h)
  shade.addColorStop(0, 'rgba(10, 4, 10, 0.05)')
  shade.addColorStop(0.5, 'rgba(10, 4, 10, 0.3)')
  shade.addColorStop(1, 'rgba(7, 8, 30, 0.88)')
  ctx.fillStyle = shade
  ctx.fillRect(0, 0, w, h)
  ctx.fillStyle = COLORS.white
  ctx.fillRect(w / 2 - 7, 0, 14, h * 0.86)
}

function drawUpperWall(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const shade = ctx.createLinearGradient(0, h, 0, 0)
  shade.addColorStop(0, '#23307c')
  shade.addColorStop(0.35, '#121a4a')
  shade.addColorStop(1, COLORS.night)
  ctx.fillStyle = shade
  ctx.fillRect(0, 0, w, h)
}

function drawDome(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const shade = ctx.createLinearGradient(0, h, 0, 0)
  shade.addColorStop(0, '#080d2c')
  shade.addColorStop(1, '#141c52')
  ctx.fillStyle = shade
  ctx.fillRect(0, 0, w, h)
  ctx.fillStyle = '#5c3716'
  for (let i = 0; i < 32; i++) ctx.fillRect((i / 32) * w, 0, 9, h)
  for (const y of [0.12, 0.45, 0.9]) ctx.fillRect(0, h * y, w, 9)
}
