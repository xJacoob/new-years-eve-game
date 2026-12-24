import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { type Group, Vector3 } from 'three'
import { createConfetti } from './confetti.ts'
import { HIT_MS, JOY_MS, PARTY_MS, STRIKE_MS, type Cue } from './director.ts'
import { createFireworks } from './fireworks.ts'
import { type deskPlace, PODIUM } from './layout.ts'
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
  /** Początek finału. null: gra trwa. */
  finale: { at: number; reveals: { at: number; x: number; height: number }[] } | null
  rockets: { id: string; at: number; target: Place }[]
  quality: Quality
}) {
  const { cue, target, finale, rockets, quality } = props
  const nextParty = useRef({ confetti: 0, fireworks: 0 })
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
    if (kind === 'podium' && finale) {
      const add = (at: number, run: () => void) => plan.current.push({ at, run })
      for (let i = 0; i < 14; i++) {
        const angle = (i / 14) * Math.PI * 2
        add(finale.at + STRIKE_MS + 40 + (i % 5) * 90, () =>
          fireworks.launch({
            at: [Math.cos(angle) * 2.9, 7.6 + Math.sin(angle) * 1.7, -7],
            color: pick(SPARKS),
            power: 1.6 + Math.random(),
          }),
        )
      }
      for (const { at, x, height } of finale.reveals) {
        add(at, () => {
          confetti.fire([x - 0.9, height, PODIUM.z], 3.2)
          confetti.fire([x + 0.9, height, PODIUM.z], 3.2)
        })
        for (let i = 0; i < 7; i++) {
          add(at + i * 130, () =>
            fireworks.launch({
              at: [x + around(2.2), height + 3 + around(1.2), PODIUM.z - 2],
              color: pick(SPARKS),
              power: 1.8 + Math.random() * 1.2,
            }),
          )
        }
      }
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
    // Zabawa trwa, dopóki prowadzący nie zakończy: deszcz konfetti i pojedyncze wybuchy.
    if (finale && now > finale.at + PARTY_MS - 1200) {
      const wild = now < finale.at + PARTY_MS + 5000
      if (now > nextParty.current.confetti) {
        nextParty.current.confetti = now + (wild ? 650 : 1100)
        confetti.fire([around(5), 8.5 + around(1), around(3) - 1], 4)
      }
      if (now > nextParty.current.fireworks) {
        nextParty.current.fireworks = now + (wild ? 260 : 900)
        fireworks.launch({
          at: [around(6.5), 7.5 + around(1.8), -5.5 + around(1)],
          color: pick(SPARKS),
          power: 2 + Math.random() * 1.8,
        })
      }
    }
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
