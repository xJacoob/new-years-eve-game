import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { Color, type Group, type InstancedMesh, Object3D } from 'three'
import type { PublicPlayer } from '../../../shared/types.ts'
import { font, paint, seeded, toTexture } from './canvas.ts'
import { Board, Desk } from './Desk.tsx'
import { type Act, PARTY_MS, revealTimes } from './director.ts'
import { Dude } from './Dude.tsx'
import { PODIUM, podiumPlan, sidePlace } from './layout.ts'
import { lookOf } from './looks.ts'
import { COLORS } from './theme.ts'

const EDGE = { 1: '#ffd977', 2: '#5f8dff', 3: '#5f8dff' } as Record<number, string>
const FRONT = { 1: '#8a5a12', 2: '#142a8c', 3: '#142a8c' } as Record<number, string>
/** Zwycięzca najpierw wyskakuje, a chwilę później dostaje koronę. */
const CROWN_MS = 900

/** Podium: stopnie wyrastają ze sceny, a najlepsi wyskakują z nich po kolei: 3, 2, 1. */
export function Finale({ players, startedAt }: { players: PublicPlayer[]; startedAt: number }) {
  const onPodium = players.filter((player) => player.place <= 3)
  const others = players.filter((player) => player.place > 3)
  const plan = podiumPlan(players.map((player) => player.place))
  const times = revealTimes(players)
  return (
    <group>
      {plan.map((block) => {
        const here = onPodium.filter((player) => player.place === block.place)
        const revealAt = startedAt + (times.get(block.place) ?? 0)
        return (
          <Block key={block.place} {...block} startedAt={startedAt}>
            {here.map((player, i) => (
              <Medalist
                key={player.id}
                player={player}
                x={block.spots[i]! - block.x}
                height={block.height}
                size={block.dude}
                board={block.board}
                revealAt={revealAt}
              />
            ))}
          </Block>
        )
      })}
      {others.map((player, i) => {
        const { position, turn, scale } = sidePlace(i, others.length)
        const look = lookOf(player.seat)
        return (
          <group key={player.id} position={position} rotation-y={turn} scale={scale}>
            <Desk name={player.name} score={player.score} look={look} />
            <group position-z={-0.7}>
              <Clapper player={player} startedAt={startedAt} />
            </group>
          </group>
        )
      })}
    </group>
  )
}

function Clapper({ player, startedAt }: { player: PublicPlayer; startedAt: number }) {
  // Każdy klaszcze we własnym rytmie.
  const act = useMemo((): Act => ({ kind: 'clap', at: startedAt - player.seat * 170 }), [startedAt, player.seat])
  return <Dude look={lookOf(player.seat)} act={act} seed={player.seat} />
}

function Block(props: {
  place: number
  x: number
  width: number
  height: number
  startedAt: number
  children: React.ReactNode
}) {
  const { place, x, width, height, startedAt, children } = props
  const group = useRef<Group>(null)
  useFrame(() => {
    // Wyrasta ze sceny, gdy kamera pokazuje całą salę.
    const rise = Math.min(1, Math.max(0, (performance.now() - startedAt - PARTY_MS - 500) / 1300))
    group.current!.position.y = -((1 - rise) ** 3) * (height + 0.2)
    group.current!.visible = rise > 0
  })
  const bars = useMemo(() => edgeBars(width, height, PODIUM.depth), [width, height])
  return (
    <group ref={group} position={[x, 0, PODIUM.z]}>
      <mesh position-y={height / 2}>
        <boxGeometry args={[width - 0.04, height, PODIUM.depth]} />
        <meshStandardMaterial color={FRONT[place]} roughness={0.35} metalness={0.3} />
      </mesh>
      {bars.map(({ at, size }, i) => (
        <mesh key={i} position={at}>
          <boxGeometry args={size} />
          <meshBasicMaterial color={EDGE[place]} />
        </mesh>
      ))}
      <Medal place={place} at={[0, height - 0.02, PODIUM.depth / 2 + 0.07]} />
      {children}
    </group>
  )
}

/** Świecące listwy na widocznych krawędziach bloku. */
function edgeBars(w: number, h: number, d: number) {
  const t = 0.07
  const [x, z] = [w / 2 - t / 2, d / 2]
  return [
    { at: [0, h, z], size: [w, t, t] },
    { at: [0, t / 2, z], size: [w, t, t] },
    { at: [-x, h / 2, z], size: [t, h, t] },
    { at: [x, h / 2, z], size: [t, h, t] },
    { at: [-x, h, 0], size: [t, t, d] },
    { at: [x, h, 0], size: [t, t, d] },
  ] as { at: [number, number, number]; size: [number, number, number] }[]
}

/** Okrągły numer miejsca na górnej krawędzi stopnia. */
function Medal({ place, at }: { place: number; at: [number, number, number] }) {
  const texture = useMemo(
    () =>
      toTexture(
        paint(256, 256, (ctx, size) => {
          ctx.fillStyle = place === 1 ? COLORS.gold : place === 2 ? '#d5dcf0' : '#d18a55'
          ctx.fillRect(0, 0, size, size)
          ctx.strokeStyle = COLORS.white
          ctx.lineWidth = 18
          ctx.beginPath()
          ctx.arc(size / 2, size / 2, size / 2 - 9, 0, Math.PI * 2)
          ctx.stroke()
          ctx.fillStyle = COLORS.night
          ctx.font = font(210, 900)
          ctx.textAlign = 'center'
          ctx.textBaseline = 'middle'
          ctx.fillText(String(place), size / 2, size / 2 + 10)
        }),
      ),
    [place],
  )
  return (
    <mesh position={at}>
      <circleGeometry args={[0.3, 40]} />
      <meshBasicMaterial map={texture} />
    </mesh>
  )
}

function Medalist(props: {
  player: PublicPlayer
  x: number
  height: number
  size: number
  board: number
  revealAt: number
}) {
  const { player, x, height, size, board, revealAt } = props
  const look = lookOf(player.seat)
  const dude = useRef<Group>(null)
  const plate = useRef<Group>(null)
  const act = useMemo((): Act => ({ kind: 'dance', at: revealAt + 450 + player.seat * 40 }), [revealAt, player.seat])
  useFrame(() => {
    // Wyskakuje ze środka stopnia jak z pudełka, trochę za wysoko, i ląduje.
    const t = Math.min(1, Math.max(0, (performance.now() - revealAt) / 650))
    dude.current!.visible = t > 0
    dude.current!.position.y = height - 2.6 * (1 - t) ** 2 + 1.1 * Math.sin(Math.PI * t)
    const pop = Math.min(1, Math.max(0, (performance.now() - revealAt - 200) / 350))
    plate.current!.scale.setScalar(Math.max(0.001, board * (pop + 0.2 * Math.sin(Math.PI * pop))))
  })
  return (
    <>
      <group ref={dude} position-x={x} scale={size}>
        <Dude look={look} act={act} seed={player.seat} crownAt={player.place === 1 ? revealAt + CROWN_MS : undefined} />
      </group>
      <group ref={plate} position={[x, height * 0.5 - 0.17, PODIUM.depth / 2 + 0.14]}>
        <Board name={player.name} score={player.score} color={look.color} ink={look.ink} edge={COLORS.white} />
      </group>
    </>
  )
}

const TINTS = [COLORS.gold, '#2b48d8', COLORS.white, '#e5383b', '#f060ab', '#d98e1b', '#23a052']

/** Balony spadające spod kopuły. Lądują, odbijają się i zostają na scenie. */
export function BalloonDrop({ startedAt, count }: { startedAt: number; count: number }) {
  const mesh = useRef<InstancedMesh>(null)
  const balloons = useMemo(() => {
    const random = seeded(29)
    return Array.from({ length: count }, (_, i) => {
      let [x, z] = [0, 0]
      // Losujemy tak długo, aż leżący balon nie będzie zasłaniać podium, pulpitów ani kamery.
      do {
        const angle = random() * Math.PI * 2
        const radius = 7.2 * Math.sqrt(random())
        x = Math.sin(angle) * radius
        z = Math.cos(angle) * radius
      } while ((z > -4.2 && z < 0.3) || z > 3.6)
      // Te z przodu spadają od razu, zanim zaczną się odsłaniać miejsca.
      const front = z > 0
      return {
        x,
        z,
        size: 0.17 + random() * 0.12,
        delay: PARTY_MS - 1600 + random() * (front ? 1200 : 9000),
        speed: (front ? 2.4 : 1.7) + random() * 0.9,
        swing: random() * 6.28,
        color: new Color(TINTS[i % TINTS.length]),
      }
    })
  }, [count])
  const spot = useMemo(() => new Object3D(), [])

  useEffect(() => {
    balloons.forEach(({ color }, i) => mesh.current!.setColorAt(i, color))
    mesh.current!.instanceColor!.needsUpdate = true
  }, [balloons])

  useFrame(({ clock }) => {
    const now = performance.now()
    balloons.forEach(({ x, z, size, delay, speed, swing }, i) => {
      const t = Math.max(0, (now - startedAt - delay) / 1000)
      const fallen = 12.5 - speed * t
      const since = Math.max(0, -fallen / speed)
      const sway = fallen > 0 ? 0.5 * Math.sin(t * 1.3 + swing) : 0.04 * Math.sin(clock.elapsedTime + swing)
      const bounce = 0.7 * Math.abs(Math.sin(since * 2.6)) * Math.exp(-since * 1.1)
      spot.position.set(x + sway, size * 1.15 + Math.max(0, fallen) + (fallen > 0 ? 0 : bounce), z)
      spot.rotation.z = sway * 0.5
      spot.scale.set(size, size * 1.15, size).multiplyScalar(t > 0 ? 1 : 0.001)
      spot.updateMatrix()
      mesh.current!.setMatrixAt(i, spot.matrix)
    })
    mesh.current!.instanceMatrix.needsUpdate = true
  })
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, count]} frustumCulled={false}>
      <sphereGeometry args={[1, 18, 14]} />
      <meshStandardMaterial roughness={0.2} metalness={0.2} envMapIntensity={1.3} />
    </instancedMesh>
  )
}
