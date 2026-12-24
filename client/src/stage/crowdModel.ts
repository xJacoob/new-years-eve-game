import {
  BufferAttribute,
  type BufferGeometry,
  CapsuleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Matrix4,
  ShaderMaterial,
  Sphere,
  SphereGeometry,
  Vector3,
} from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { seeded } from './canvas.ts'
import { STAND } from './layout.ts'

// Widz z publiczności: jeden wspólny model rysowany setki razy. Ruchy każdego liczy karta
// graficzna, więc tłum prawie nic nie kosztuje.

/** Która część modelu. Numery zna też shader. */
const PART = { body: 0, left: 1, right: 2, head: 3, mouth: 4, stick: 5, cone: 6, topHat: 7, bow: 8, bun: 9 }
/** Z czego jest zrobiona, czyli skąd bierze kolor. */
const PAINT = { cloth: 0, skin: 1, white: 2, dark: 3, mouth: 4, accent: 5, glow: 6 }

function buildModel() {
  const pieces: BufferGeometry[] = []
  const add = (
    geometry: BufferGeometry,
    part: keyof typeof PART,
    paint: keyof typeof PAINT,
    at: [number, number, number],
    scale: [number, number, number] = [1, 1, 1],
    turn = 0,
  ) => {
    const matrix = new Matrix4().makeRotationZ(turn).scale(new Vector3(...scale)).setPosition(...at)
    geometry.applyMatrix4(matrix)
    geometry.deleteAttribute('uv')
    const count = geometry.attributes.position!.count
    geometry.setAttribute('part', new BufferAttribute(new Float32Array(count).fill(PART[part]), 1))
    geometry.setAttribute('paint', new BufferAttribute(new Float32Array(count).fill(PAINT[paint]), 1))
    pieces.push(geometry)
  }
  const ball = (w = 10, h = 7) => new SphereGeometry(1, w, h)

  add(new CapsuleGeometry(0.36, 0.55, 3, 12), 'body', 'cloth', [0, 0.72, 0], [1, 1, 0.86])
  for (const side of [-1, 1]) {
    const arm = side < 0 ? 'left' : 'right'
    add(new CapsuleGeometry(0.095, 0.34, 2, 7), arm, 'cloth', [side * 0.33, 0.96, 0])
    add(ball(8, 6), arm, 'white', [side * 0.33, 0.68, 0], [0.135, 0.145, 0.11])
    add(ball(9, 7), 'head', 'white', [side * 0.155, 1.94, 0.37], [0.13, 0.155, 0.1])
    add(ball(6, 5), 'head', 'dark', [side * 0.14, 1.93, 0.46], [0.055, 0.065, 0.035])
  }
  add(ball(16, 12), 'head', 'skin', [0, 1.82, 0], [0.47, 0.45, 0.44])
  add(ball(8, 6), 'head', 'accent', [0, 1.8, 0.46], [0.07, 0.065, 0.06])
  // Dolna połowa kuli z paskiem zębów, czyli uśmiech.
  add(new SphereGeometry(1, 12, 5, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), 'mouth', 'mouth', [0, 1.68, 0.35], [0.17, 0.15, 0.1])
  add(new CapsuleGeometry(0.018, 0.2, 2, 6), 'mouth', 'white', [0, 1.675, 0.445], [1, 1, 1], Math.PI / 2)
  add(new CylinderGeometry(0.04, 0.04, 0.62, 6), 'stick', 'glow', [0.33, 0.36, 0.04])

  add(new ConeGeometry(0.24, 0.5, 12), 'cone', 'accent', [0, 2.42, 0])
  add(ball(7, 5), 'cone', 'white', [0, 2.7, 0], [0.08, 0.08, 0.08])
  add(new CylinderGeometry(0.27, 0.25, 0.4, 14), 'topHat', 'dark', [0, 2.42, 0])
  add(new CylinderGeometry(0.42, 0.42, 0.04, 16), 'topHat', 'dark', [0, 2.22, 0])
  add(new CylinderGeometry(0.265, 0.26, 0.08, 14), 'topHat', 'accent', [0, 2.29, 0])
  for (const side of [-1, 1]) {
    add(new ConeGeometry(0.16, 0.28, 8), 'bow', 'accent', [side * 0.14, 2.3, 0.1], [1, 1, 0.5], side * 1.57)
  }
  add(ball(8, 6), 'bun', 'dark', [0, 1.98, -0.08], [0.5, 0.36, 0.46])
  add(ball(8, 6), 'bun', 'dark', [0, 2.36, -0.05], [0.17, 0.16, 0.17])
  return mergeGeometries(pieces)
}

const CLOTHES = ['#d8344a', '#2b7fd6', '#e8a92b', '#7a45cf', '#1f9a58', '#e15aa0', '#e8702a', '#1a9a96', '#c9d2ff']
const CREAM = new Color('#ffdcc0')
const ACCENTS = ['#ffd34d', '#ff5d73', '#6db8ff', '#8dffb0', '#ff8ae0', '#fff2c9']

/** Widzowie w trzech sektorach. Gdy kamera patrzy na scenę, środkowy nie jest rysowany. */
export function buildCrowd(spacing: number) {
  const model = buildModel()
  const random = seeded(17)
  const pick = <T,>(list: T[]) => list[Math.floor(random() * list.length)]!
  const sectors = 3
  const people = Array.from({ length: sectors }, () => ({
    place: [] as number[],
    look: [] as number[],
    cloth: [] as number[],
    skin: [] as number[],
    accent: [] as number[],
  }))
  for (let tier = 0; tier < STAND.tiers; tier++) {
    const radius = STAND.radius(tier) + 0.6
    const step = spacing / radius
    const count = Math.floor((2 * STAND.angle - 0.06) / step)
    for (let i = 0; i <= count; i++) {
      const angle = -STAND.angle + 0.03 + (i + (tier % 2) / 2) * step + (random() - 0.5) * step * 0.25
      if (angle > STAND.angle - 0.03) continue
      const sector = Math.min(sectors - 1, Math.floor(((angle / STAND.angle + 1) / 2) * sectors))
      const { place, look, cloth, skin, accent } = people[sector]!
      const seed = random()
      const at = radius + (random() - 0.5) * 0.25
      place.push(Math.sin(angle) * at, STAND.top(tier), Math.cos(angle) * at, angle + Math.PI + (random() - 0.5) * 0.25)
      // Szósta część bez nakrycia głowy, reszta losowo jedno z czterech.
      const hat = random() < 0.17 ? 0 : 6 + Math.floor(random() * 4)
      look.push(seed, 0.82 + random() * 0.16, hat, random() < 0.38 ? 1 : 0)
      const color = new Color(pick(CLOTHES))
      color.toArray(cloth, cloth.length)
      // Bajkowa cera w odcieniu ubrania, tak samo jak u ludzików graczy.
      color.lerp(CREAM, 0.45 + random() * 0.3).toArray(skin, skin.length)
      new Color(pick(ACCENTS)).toArray(accent, accent.length)
    }
  }
  return people.map((data, sector) => {
    const geometry = new InstancedBufferGeometry()
    geometry.index = model.index
    for (const name of ['position', 'normal', 'part', 'paint']) geometry.setAttribute(name, model.attributes[name]!)
    geometry.instanceCount = data.place.length / 4
    const width = { place: 4, look: 4, cloth: 3, skin: 3, accent: 3 }
    for (const name of Object.keys(width) as (keyof typeof width)[]) {
      geometry.setAttribute(name, new InstancedBufferAttribute(new Float32Array(data[name]), width[name]))
    }
    // Bryła, po której silnik poznaje, czy sektor w ogóle jest w kadrze.
    const middle = ((sector + 0.5) / sectors - 0.5) * 2 * STAND.angle
    geometry.boundingSphere = new Sphere(new Vector3(Math.sin(middle) * 14, 3, Math.cos(middle) * 14), 11)
    return geometry
  })
}

export function crowdMaterial() {
  return new ShaderMaterial({
    uniforms: {
      time: { value: 0 },
      /** Od 0 do 1: radość, buczenie, bujanie się do muzyki. */
      joy: { value: 0 },
      boo: { value: 0 },
      dance: { value: 0 },
      /** Jak jasno są oświetlone trybuny. */
      level: { value: 0.35 },
    },
    vertexShader: /* glsl */ `
      attribute float part;
      attribute float paint;
      attribute vec4 place;
      attribute vec4 look;
      attribute vec3 cloth;
      attribute vec3 skin;
      attribute vec3 accent;
      uniform float time;
      uniform float joy;
      uniform float boo;
      uniform float dance;
      varying vec3 tint;
      varying vec3 facing;
      varying float glow;

      mat2 turn(float angle) {
        float c = cos(angle), s = sin(angle);
        return mat2(c, s, -s, c);
      }

      void main() {
        float seed = look.x;
        float phase = seed * 6.283;
        float t = time + seed * 0.35;
        vec3 at = position;
        vec3 n = normal;

        // Fala: wąski garb biegnie dookoła trybun, a kto w nim jest, ten skacze z rękami w górze.
        float around = atan(place.x, place.z);
        float crest = pow(max(0.0, cos(around * 1.5 - time * 2.6)), 10.0) * joy;
        float style = floor(fract(seed * 7.31) * 4.0); // 0 klaszcze, 1 macha, 2 ręce w górze, 3 boksuje powietrze
        float jump = abs(sin(t * 5.6 + phase)) * (style < 0.5 ? 0.12 : 0.34);

        bool isArm = part > 0.5 && part < 2.5 || part > 4.5 && part < 5.5;
        if (isArm) {
          float side = position.x < 0.0 ? -1.0 : 1.0;
          // Zwykle: ręce w dół, a przy muzyce lekkie bujanie.
          float outward = 0.35 + dance * (0.5 + 0.3 * sin(t * 5.76 + side));
          float forward = 0.25 + dance * 0.7;
          float reach = 1.0;
          // Radość
          float open = 0.5 + 0.5 * sin(t * 13.0 + phase);
          float o = style < 0.5 ? -0.3 + 0.55 * open
            : style < 1.5 ? (side > 0.0 ? 2.65 + 0.4 * sin(t * 9.0 + phase) : 0.6)
            : style < 2.5 ? 2.55 + 0.22 * sin(t * 7.0 + phase)
            : 2.7 + 0.35 * sin(t * 8.0 + side * 1.57);
          float f = style < 0.5 ? 1.55 : 0.15;
          o = mix(o, 2.75, crest);
          f = mix(f, 0.0, crest);
          outward = mix(outward, o, joy);
          forward = mix(forward, f, joy);
          reach = mix(reach, style < 0.5 ? 1.05 : 1.35, joy);
          // Buczenie: ręce na głowie
          outward = mix(outward, 3.05, boo);
          forward = mix(forward, -0.3, boo);
          reach = mix(reach, 1.62, boo);

          vec3 shoulder = vec3(side * 0.33, 1.2, 0.0);
          at -= shoulder;
          at.y *= reach;
          mat2 swing = turn(side * outward);
          mat2 lift = turn(-forward);
          at.xy = swing * at.xy;
          at.yz = lift * at.yz;
          n.xy = swing * n.xy;
          n.yz = lift * n.yz;
          at += shoulder;
        }
        if (part > 2.5 && !isArm) {
          if (part > 3.5 && part < 4.5) {
            // Usta: szeroko otwarte z radości, a przy buczeniu małe "u".
            vec2 shape = mix(mix(vec2(1.0, 0.6), vec2(1.1, 1.25), joy), vec2(0.55, 1.35), boo);
            at.xy = vec2(0.0, 1.68) + (at.xy - vec2(0.0, 1.68)) * shape;
          }
          float shake = 0.42 * sin(t * 7.0 + phase) * boo + 0.25 * sin(t * 0.7 + phase) * (1.0 - joy);
          float tip = 0.12 * sin(t * 5.76 + phase) * max(dance, joy) ;
          mat2 yaw = turn(shake);
          mat2 roll = turn(tip);
          at.xz = yaw * at.xz;
          n.xz = yaw * n.xz;
          at.y -= 1.4;
          at.xy = roll * at.xy;
          n.xy = roll * n.xy;
          at.y += 1.4;
          // Tylko jedno nakrycie głowy z czterech, reszta kurczy się do punktu.
          if (part > 5.5 && abs(part - look.z) > 0.5) at = vec3(0.0, 1.8, 0.0);
        }
        if (part > 4.5 && part < 5.5 && (look.w < 0.5 || boo > 0.5)) at = vec3(0.0, 1.0, 0.0);

        at.y += jump * joy + crest * 0.45 + dance * (1.0 - joy) * 0.07 * abs(sin(t * 5.76));
        at.x += dance * (1.0 - joy) * 0.05 * sin(t * 5.76 + phase);

        float c = cos(place.w), s = sin(place.w);
        mat3 heading = mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c);
        vec3 world = heading * (at * look.y) + place.xyz;
        facing = heading * n;
        glow = paint > 5.5 ? 1.0 : 0.0;
        tint = paint < 0.5 ? cloth : paint < 1.5 ? skin : paint < 2.5 ? vec3(0.95)
          : paint < 3.5 ? vec3(0.02, 0.02, 0.035) : paint < 4.5 ? vec3(0.25, 0.01, 0.03) : accent;
        gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(world, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float level;
      varying vec3 tint;
      varying vec3 facing;
      varying float glow;
      void main() {
        vec3 n = normalize(facing);
        // Główne światło pada od sceny, a z góry dochodzi chłodny blask sali.
        float key = max(0.0, dot(n, normalize(vec3(0.25, 0.55, -0.8))));
        vec3 light = vec3(1.0, 0.9, 0.76) * (0.2 + 0.85 * key) + vec3(0.12, 0.17, 0.42) * (0.5 + 0.5 * n.y);
        gl_FragColor = vec4(tint * mix(light * level, vec3(0.6 + 0.6 * level), glow), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
}
