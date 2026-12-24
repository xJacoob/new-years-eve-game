import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { type Group, Vector3 } from 'three'
import { createConfetti } from './confetti.ts'
import { HIT_MS, JOY_MS, type Cue } from './director.ts'
import { createFireworks } from './fireworks.ts'
import type { deskPlace } from './layout.ts'
import { COLORS, NO_REFLECTION, type Quality } from './theme.ts'

type Place = ReturnType<typeof deskPlace>
type Effect = { at: number; run: () => void }

const SPARKS = ['#ffd36b', '#ff5d73', '#6db8ff', '#8dffb0', '#ff8ae0', '#ffffff']
const pick = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)]!
const around = (range: number) => (Math.random() - 0.5) * 2 * range

/** Fajerwerki, konfetti i rakieta na scenie. Program układamy na początku każdego zdarzenia. */
export function Effects(props: {
  cue: Cue | null
  /** Pulpit gracza, którego dotyczy zdarzenie. */
  target: Place | null
  rockets: { id: string; at: number; target: Place }[]
  quality: Quality
}) {
  const { cue, target, rockets, quality } = props
  const high = quality === 'high'
  const fireworks = useMemo(() => createFireworks(12, high ? 150 : 60), [high])
  const confetti = useMemo(() => createConfetti(8, high ? 170 : 70), [high])
  const plan = useRef<Effect[]>([])

  useEffect(() => {
    const kind = cue?.event.kind
    // Szybkie zgłoszenie po czyjejś pomyłce nie kasuje lecącej rakiety.
    if (kind !== 'buzz') plan.current = []
    if (!cue || cue.at === -Infinity || kind === 'undo') {
      fireworks.clear()
      confetti.clear()
      return
    }
    if (!target) return
    const [x, , z] = target.position
    const add = (ms: number, run: () => void) => plan.current.push({ at: cue.at + ms, run })

    if (kind === 'correct') {
      for (const ms of [120, 1500, 2900]) {
        add(ms, () => {
          confetti.fire([x - 2.4, 0.4, z + 1.8], 3.4)
          confetti.fire([x + 2.4, 0.4, z + 1.8], 3.4)
        })
      }
      for (let ms = 250; ms < JOY_MS - 500; ms += 230) {
        add(ms, () =>
          fireworks.launch({
            at: [x + around(3.4), 3.7 + around(1.4), z - 1.1 + around(0.4)],
            color: pick(SPARKS),
            power: 1.8 + Math.random() * 1.5,
          }),
        )
      }
    }
    if (kind === 'wrong') {
      const hit = (color: string, power: number) => () =>
        fireworks.launch({ at: [x, 1.9 * target.scale, z - 0.5], color, power })
      add(HIT_MS, hit('#ffb347', 4))
      add(HIT_MS + 40, hit('#ff5d3b', 2.8))
      add(HIT_MS + 110, hit('#ffffff', 2))
    }
  }, [cue, fireworks, confetti])

  useFrame(({ gl }, delta) => {
    const now = performance.now()
    plan.current = plan.current.filter((effect) => {
      if (effect.at > now) return true
      // Spóźnionych o ponad sekundę nie nadrabiamy, np. gdy okno było ukryte.
      if (now - effect.at < 1000) effect.run()
      return false
    })
    fireworks.update(delta, gl)
    confetti.update(delta, gl)
  })

  return (
    <group>
      <primitive object={fireworks.points} layers={NO_REFLECTION} />
      <primitive object={confetti.points} layers={NO_REFLECTION} />
      {rockets.map(({ id, at, target }) => (
        <Rocket
          key={id}
          at={at}
          target={target}
          trail={(at) => fireworks.launch({ at, color: '#ffb347', power: 0.55 })}
        />
      ))}
    </group>
  )
}

/** Rakieta nadlatuje łukiem od strony widowni i trafia w ludzika. */
function Rocket(props: { at: number; target: Place; trail: (at: [number, number, number]) => void }) {
  const { at, target, trail } = props
  const group = useRef<Group>(null)
  const lastTrail = useRef(0)
  const path = useMemo(() => {
    const [x, , z] = target.position
    const side = x > 0.1 ? -1 : 1
    const start = new Vector3(x + side * 5, 1.4, 4.5)
    const peak = new Vector3(x + side * 2.6, 6.4, z + 4)
    const end = new Vector3(x, 1.8 * target.scale, z - 0.4)
    return (t: number, out: Vector3) =>
      out
        .copy(start)
        .multiplyScalar((1 - t) ** 2)
        .addScaledVector(peak, 2 * t * (1 - t))
        .addScaledVector(end, t * t)
  }, [target])

  const [here, ahead] = useMemo(() => [new Vector3(), new Vector3()], [])
  useFrame(() => {
    const t = (performance.now() - at) / HIT_MS
    const rocket = group.current!
    rocket.visible = t > 0 && t < 1
    if (!rocket.visible) return
    path(t, here)
    path(Math.min(t + 0.02, 1.02), ahead)
    rocket.position.copy(here)
    rocket.lookAt(ahead)
    if (performance.now() - lastTrail.current > 95) {
      lastTrail.current = performance.now()
      trail(here.toArray())
    }
  })

  return (
    <group ref={group} visible={false} scale={1.5}>
      {/* Model stoi pionowo, a lecieć ma przodem, stąd obrót. */}
      <group rotation-x={Math.PI / 2}>
        <mesh>
          <cylinderGeometry args={[0.13, 0.13, 0.55, 20]} />
          <meshStandardMaterial color="#e5383b" roughness={0.35} />
        </mesh>
        <mesh position-y={0.42}>
          <coneGeometry args={[0.17, 0.32, 20]} />
          <meshStandardMaterial color={COLORS.gold} roughness={0.3} metalness={0.4} />
        </mesh>
        {[-0.1, 0.1].map((y) => (
          <mesh key={y} position-y={y}>
            <cylinderGeometry args={[0.135, 0.135, 0.07, 20]} />
            <meshStandardMaterial color={COLORS.white} />
          </mesh>
        ))}
        <mesh position={[0, -0.6, -0.1]}>
          <cylinderGeometry args={[0.02, 0.02, 0.9, 8]} />
          <meshStandardMaterial color="#c9a06a" />
        </mesh>
        <mesh position-y={-0.4} rotation-x={Math.PI}>
          <coneGeometry args={[0.12, 0.38, 16]} />
          <meshBasicMaterial color="#ffd36b" />
        </mesh>
      </group>
    </group>
  )
}
