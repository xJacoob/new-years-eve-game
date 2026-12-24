import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import { Color, type Group, type Mesh, MeshBasicMaterial, MeshStandardMaterial } from 'three'
import { Accessory, Ball, Crown, GEAR_CENTER, Hair, HATS, Moustache } from './Accessories.tsx'
import { font, paint as paintCanvas, toTexture } from './canvas.ts'
import { HIT_MS, type Act } from './director.ts'
import type { Look } from './looks.ts'
import { actPose, lostGear, sootOf, standing } from './poses.ts'
import { COLORS } from './theme.ts'

type Props = {
  look: Look
  /** Muzyka gra: ludzik się buja. */
  dancing?: boolean
  /** Telefon rozłączony: ludzik śpi na stojąco. */
  asleep?: boolean
  /** Zablokowany w tej piosence: leży osmalony. */
  locked?: boolean
  /** Odpowiada: ręka w górze. */
  raised?: boolean
  /** Trwająca animacja, np. radość albo upadek. */
  act?: Act
  /** Kąt, pod którym patrzy na innego gracza. */
  gaze?: number | null
  /** Chwila, w której na głowę spada korona. */
  crownAt?: number
  /** Przesuwa ruchy w czasie, żeby ludziki nie ruszały się jak jeden. */
  seed?: number
}

const BEAT = (Math.PI * 2 * 110) / 60 // 110 uderzeń na minutę
const starMaterial = new MeshBasicMaterial({ color: '#ffd34d' })
/** Zablokowany bez animacji, np. po odświeżeniu strony: od dawna leży. */
const LONG_AGO: Act = { kind: 'fall', at: -60_000 }

/** Ludzik z kul i kapsułek. Stoi w punkcie zero, przodem do kamery (w stronę +z). */
export function Dude(props: Props) {
  const { look, dancing, asleep, locked = false, raised, gaze = null, crownAt, seed = 0 } = props
  const { color, accessory } = look
  const act = props.act ?? (locked ? LONG_AGO : undefined)
  const whole = useRef<Group>(null)
  const body = useRef<Group>(null)
  const head = useRef<Group>(null)
  const eyes = useRef<Group>(null)
  const pupils = useRef<Group>(null)
  const crosses = useRef<Group>(null)
  const smile = useRef<Group>(null)
  const gear = useRef<Group>(null)
  const lost = useRef<Group>(null)
  const stars = useRef<Group>(null)
  const crown = useRef<Group>(null)
  const snore = useRef<Group>(null)
  const arms = [useRef<Group>(null), useRef<Group>(null)]
  /** Od 0 do 1: jak bardzo tańczy, śpi, trzyma rękę w górze i patrzy na kogoś. */
  const energy = useRef(0)
  const sleep = useRef(0)
  const lift = useRef(0)
  const glance = useRef(0)
  const soot = useRef(0)

  const paints = useMemo(() => {
    const plain = (tint: string | Color, roughness = 0.55, metalness = 0) =>
      new MeshStandardMaterial({ color: tint, roughness, metalness })
    return {
      suit: plain(color),
      skin: plain(new Color(color).lerp(new Color('#ffdcc0'), 0.72), 0.6),
      nose: plain(new Color(color).lerp(new Color('#ff8f70'), 0.55), 0.5),
      white: plain('#ffffff', 0.25),
      dark: plain('#10131f', 0.35),
      mouth: plain('#6d1024', 0.6),
      tongue: plain('#ff7d8c', 0.6),
      gold: plain(COLORS.gold, 0.3, 0.5),
      hair: plain(look.hair?.color ?? '#000000', 0.8),
      // Kontrastowy kolor dodatków, żeby nie zlewały się z ubraniem.
      party: plain(new Color(color).offsetHSL(0.45, 0.1, 0), 0.4),
    }
  }, [color, look])
  /** Kolory wyjściowe i osmalone. */
  const tones = useMemo(
    () =>
      Object.values(paints).map((material) => {
        const { r, g, b } = material.color
        const light = 0.05 + 0.34 * (r * 0.3 + g * 0.59 + b * 0.11)
        return { material, color: material.color.clone(), burnt: new Color(light, light, light * 1.08) }
      }),
    [paints],
  )

  useFrame(({ clock }, delta) => {
    const t = clock.elapsedTime + seed * 3.7
    const follow = (ref: { current: number }, target: number, speed: number) =>
      (ref.current += (target - ref.current) * Math.min(1, delta * speed))
    const e = follow(energy, dancing ? 1 : 0, 4)
    const nap = follow(sleep, asleep ? 1 : 0, 4)
    const up = follow(lift, raised ? 1 : 0, 8)
    const turned = follow(glance, gaze ?? 0, 6)

    // 1. Zwykła poza: stoi, buja się, śpi albo się zgłasza.
    const beat = clock.elapsedTime * BEAT
    const bounce = Math.abs(Math.sin(beat / 2))
    const sway = Math.sin(beat / 2 + seed)
    const usual = standing()
    usual.squash = 1 + Math.sin(t * 2) * (0.012 + nap * 0.02) * (1 - e) + (bounce - 0.5) * 0.1 * e
    usual.move = [sway * 0.06 * e, bounce * 0.07 * e, 0]
    usual.spin = [0, turned * 0.35, sway * 0.09 * e]
    usual.head = [
      bounce * 0.1 * e + nap * 0.3,
      turned * 0.75 + Math.sin(t * 0.5) * 0.22 * (1 - e * 0.6) * (1 - nap) * (gaze === null ? 1 : 0.2),
      Math.sin(t * 0.9) * 0.05 * (1 - e) - sway * 0.16 * e,
    ]
    usual.arms.forEach((arm, i) => {
      const wave = Math.sin(beat / 2 + i * Math.PI + seed)
      arm.out = 0.42 + Math.sin(t * 1.3 + i) * 0.05 + e * (0.95 + wave * 0.45)
      arm.forward = 0.25 + e * 0.5
    })
    const hand = usual.arms[1]
    hand.out += (2.5 + Math.sin(t * 9) * 0.14 - hand.out) * up
    hand.forward *= 1 - up
    hand.reach = 1 + up * 0.75 // wyciąga się jak w kreskówce, ponad głowę

    // 2. Animacja ma pierwszeństwo.
    const ms = act ? performance.now() - act.at : 0
    const pose = (act && actPose(act, ms, accessory, usual)) ?? usual

    // 3. Poza trafia na model.
    const wide = pose.size / Math.sqrt(pose.squash)
    whole.current!.position.set(...pose.move)
    whole.current!.scale.set(wide, pose.size * pose.squash, wide)
    body.current!.rotation.set(...pose.spin)
    head.current!.rotation.set(...pose.head)
    pose.arms.forEach(({ out, forward, reach }, i) => {
      arms[i]!.current!.rotation.set(-forward, 0, (i ? 1 : -1) * out)
      arms[i]!.current!.scale.y = reach
    })
    const [gearX, gearY, gearZ] = GEAR_CENTER[accessory]
    const [moveX, moveY, moveZ] = pose.gear.move
    gear.current!.position.set(gearX + moveX, gearY + moveY, gearZ + moveZ)
    gear.current!.rotation.set(...pose.gear.turn)
    gear.current!.scale.setScalar(pose.gear.size)

    // 4. Osmalenie, leżenie i zgubiony dodatek.
    const burnt = sootOf(act, ms, locked)
    if (Math.abs(burnt - soot.current) > 0.001) {
      soot.current = burnt
      for (const tone of tones) tone.material.color.lerpColors(tone.color, tone.burnt, burnt)
    }
    const knockedOut = act?.kind === 'fall' && ms > HIT_MS
    const flying = act ? lostGear(act, ms, seed % 2 ? 1 : -1) : null
    gear.current!.visible = !flying
    if (crownAt !== undefined) {
      const fall = Math.min(1, Math.max(0, (performance.now() - crownAt) / 700))
      crown.current!.visible = fall > 0
      // Spada z góry i raz się odbija.
      const drop = fall < 0.6 ? 2.6 * (1 - (fall / 0.6) ** 2) : 0.35 * Math.sin((Math.PI * (fall - 0.6)) / 0.4)
      crown.current!.position.y = 0.36 + drop
      crown.current!.rotation.y = (1 - fall) * 9
      // Kapelusz ustępuje miejsca koronie.
      if (fall >= 0.6 && HATS.includes(accessory)) gear.current!.visible = false
    }
    lost.current!.visible = !!flying
    if (flying) {
      lost.current!.position.set(...flying.move)
      lost.current!.rotation.set(...flying.turn)
    }
    crosses.current!.visible = knockedOut
    pupils.current!.visible = !knockedOut
    stars.current!.visible = knockedOut && ms > HIT_MS + 1300
    stars.current!.rotation.y = t * 2.6

    // 5. Oczy i usta.
    const blink = (nap > 0.5 && !act) || (!knockedOut && (t * 0.31) % 1 > 0.965)
    eyes.current!.scale.set(pose.eyes, blink ? 0.08 : pose.eyes, 1)
    pupils.current!.position.x =
      gaze !== null ? turned * 0.05 : Math.sin(t * 0.7) > 0.55 ? 0.035 : Math.sin(t * 0.7) < -0.7 ? -0.035 : 0
    smile.current!.scale.set(pose.mouth[0], pose.mouth[1], 1)
    snore.current!.visible = nap > 0.5 && !act
    snore.current!.position.y = 2.35 + ((t * 0.25) % 1) * 0.3
  })

  const { suit, skin, nose, white, dark, mouth, tongue, gold } = paints
  return (
    <group>
    <group ref={whole}>
    {/* Obroty wokół środka ciała, a nie stóp: inaczej salto wyglądałoby jak wahadło. */}
    <group ref={body} position-y={1.2}>
    <group position-y={-1.2}>
      {[-0.17, 0.17].map((x) => (
        <group key={x} position-x={x}>
          <mesh material={dark} position-y={0.28}>
            <capsuleGeometry args={[0.1, 0.32, 4, 12]} />
          </mesh>
          <mesh material={dark} position={[0, 0.07, 0.07]} scale={[0.13, 0.09, 0.21]}>
            <sphereGeometry args={[1, 16, 12]} />
          </mesh>
        </group>
      ))}
      <mesh material={suit} position-y={0.92} scale={[1, 1, 0.86]}>
        <capsuleGeometry args={[0.37, 0.42, 8, 24]} />
      </mesh>
      {/* Gors koszuli i guziki */}
      <mesh material={white} position={[0, 1.08, 0.165]} scale={[0.19, 0.3, 0.17]}>
        <sphereGeometry args={[1, 20, 16]} />
      </mesh>
      {[0.98, 1.12].map((y) => (
        <mesh key={y} material={gold} position={[0, y, 0.335]}>
          <sphereGeometry args={[0.024, 10, 8]} />
        </mesh>
      ))}

      {arms.map((arm, i) => {
        const side = i ? 1 : -1
        return (
          <group key={side} ref={arm} position={[side * 0.33, 1.2, 0.02]}>
            <mesh material={suit} position-y={-0.24}>
              <capsuleGeometry args={[0.095, 0.34, 4, 12]} />
            </mesh>
            <mesh material={white} position-y={-0.52} scale={[1, 1.1, 0.8]}>
              <sphereGeometry args={[0.135, 16, 12]} />
            </mesh>
            <mesh material={white} position={[-side * 0.1, -0.46, 0.05]}>
              <sphereGeometry args={[0.055, 10, 8]} />
            </mesh>
          </group>
        )
      })}

      <group ref={head} position-y={1.42}>
        <group position-y={0.42}>
          <mesh material={skin} scale={[1.04, 0.98, 0.96]}>
            <sphereGeometry args={[0.46, 32, 24]} />
          </mesh>
          {[-1, 1].map((side) => (
            <mesh key={side} material={skin} position={[side * 0.47, -0.02, 0]} scale={[0.6, 1, 0.8]}>
              <sphereGeometry args={[0.12, 14, 10]} />
            </mesh>
          ))}

          <group ref={eyes} position={[0, 0.1, 0.385]}>
            {[-1, 1].map((side) => (
              // Jedno oko większe: od razu śmieszniej.
              <mesh key={side} material={white} position-x={side * 0.155} scale={[1, 1.12, 0.62]}>
                <sphereGeometry args={[side > 0 ? 0.165 : 0.145, 20, 16]} />
              </mesh>
            ))}
            <group ref={pupils}>
              <mesh material={dark} position={[-0.13, -0.01, 0.078]} scale={[1, 1, 0.45]}>
                <sphereGeometry args={[0.062, 14, 10]} />
              </mesh>
              <mesh material={dark} position={[0.13, 0.01, 0.09]} scale={[1, 1, 0.45]}>
                <sphereGeometry args={[0.07, 14, 10]} />
              </mesh>
            </group>
            <group ref={crosses} visible={false} position-z={0.11}>
              {[-0.155, 0.155].map((x) => (
                <group key={x} position-x={x}>
                  {[-0.78, 0.78].map((turn) => (
                    <mesh key={turn} material={dark} rotation-z={turn}>
                      <boxGeometry args={[0.2, 0.045, 0.03]} />
                    </mesh>
                  ))}
                </group>
              ))}
            </group>
          </group>
          {[-1, 1].map((side) => (
            <mesh
              key={side}
              material={dark}
              position={[side * 0.19, side > 0 ? 0.325 : 0.3, 0.365]}
              rotation-z={Math.PI / 2 - side * 0.1}
            >
              <capsuleGeometry args={[0.024, 0.13, 4, 8]} />
            </mesh>
          ))}
          <mesh material={nose} position={[0, -0.03, 0.47]}>
            <sphereGeometry args={[0.088, 18, 14]} />
          </mesh>

          {/* Uśmiech: dolna połówka spłaszczonej kuli */}
          <group ref={smile} position={[0, -0.13, 0.355]} rotation-x={0.28}>
            <mesh material={mouth} scale={[0.2, 0.17, 0.09]}>
              <sphereGeometry args={[1, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} />
            </mesh>
            <mesh material={mouth} scale={[0.2, 0.09, 1]} rotation-x={-Math.PI / 2}>
              <circleGeometry args={[1, 24]} />
            </mesh>
            <mesh material={white} position={[0, -0.04, 0.07]}>
              <boxGeometry args={[0.17, 0.06, 0.04]} />
            </mesh>
            <mesh material={tongue} position={[0.01, -0.125, 0.045]} scale={[0.1, 0.045, 0.05]}>
              <sphereGeometry args={[1, 14, 10]} />
            </mesh>
          </group>

          {look.hair && <Hair style={look.hair.style} material={paints.hair} />}
          {accessory === 'melonik' && <Moustache material={dark} />}
          <group ref={gear}>
            <Accessory kind={accessory} paints={paints} />
          </group>
          {crownAt !== undefined && (
            <group ref={crown} visible={false}>
              <Crown />
            </group>
          )}
          {/* Gwiazdki krążące nad ogłuszonym. Głowa jest odchylona, więc krążą przed czołem. */}
          <group ref={stars} visible={false} position={[0, 0.5, -0.25]}>
            {[0, 1, 2, 3].map((i) => (
              <Ball
                key={i}
                material={starMaterial}
                position={[Math.sin((i * Math.PI) / 2) * 0.52, 0, Math.cos((i * Math.PI) / 2) * 0.52]}
                radius={0.06}
              />
            ))}
          </group>
        </group>
      </group>
    </group>
    </group>
    </group>

      <group ref={lost} visible={false}>
        <Accessory kind={accessory} paints={paints} />
      </group>
      {act?.kind === 'fall' && act !== LONG_AGO && <Smoke since={act.at + HIT_MS} />}

      <group ref={snore} position={[0.42, 2.35, 0.2]} visible={false}>
        <Snore />
      </group>
    </group>
  )
}

function Snore() {
  const texture = useMemo(
    () =>
      toTexture(
        paintCanvas(192, 128, (ctx) => {
          ctx.fillStyle = COLORS.white
          for (const [size, x, y] of [[70, 8, 120], [94, 58, 98], [124, 118, 92]] as const) {
            ctx.font = font(size, 900)
            ctx.fillText('z', x, y)
          }
        }),
      ),
    [],
  )
  return (
    <mesh>
      <planeGeometry args={[0.5, 0.33]} />
      <meshBasicMaterial map={texture} transparent depthWrite={false} />
    </mesh>
  )
}

const PUFFS = Array.from({ length: 9 }, (_, i) => ({ angle: i * 2.4, delay: i * 70, size: 0.3 + (i % 3) * 0.12 }))

/** Kłęby dymu w miejscu wybuchu. Rosną, unoszą się i znikają. */
function Smoke({ since }: { since: number }) {
  const group = useRef<Group>(null)
  useFrame(() => {
    group.current!.children.forEach((puff, i) => {
      const { angle, delay, size } = PUFFS[i]!
      const age = (performance.now() - since - delay) / 1500
      puff.visible = age > 0 && age < 1
      if (!puff.visible) return
      const spread = 0.25 + age * 0.75
      puff.position.set(Math.cos(angle) * spread, 1.5 + age * 1.3 + Math.sin(i) * 0.2, 0.2 + Math.sin(angle) * spread * 0.5)
      puff.scale.setScalar(size * (0.6 + age * 1.5))
      ;((puff as Mesh).material as MeshBasicMaterial).opacity = 0.6 * (1 - age) ** 1.5
    })
  })
  return (
    <group ref={group}>
      {PUFFS.map((puff) => (
        <mesh key={puff.angle}>
          <sphereGeometry args={[1, 14, 10]} />
          <meshBasicMaterial color="#3a3d4a" transparent depthWrite={false} />
        </mesh>
      ))}
    </group>
  )
}
