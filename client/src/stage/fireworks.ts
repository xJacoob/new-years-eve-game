import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  Points,
  ShaderMaterial,
  Vector2,
  Vector3,
  type WebGLRenderer,
} from 'three'

export type Burst = { at: [number, number, number]; color: string; power: number }

/**
 * Fajerwerki rysowane jednym poleceniem. Ruch iskier liczy karta graficzna, a my podajemy
 * tylko miejsce, kolor i chwilę każdego wybuchu. Najstarszy wybuch ustępuje miejsca nowemu.
 */
export function createFireworks(bursts: number, sparks: number) {
  const total = bursts * sparks
  const burst = new Float32Array(total)
  const direction = new Float32Array(total * 3)
  const seed = new Float32Array(total)
  const point = new Vector3()
  for (let i = 0; i < total; i++) {
    burst[i] = Math.floor(i / sparks)
    seed[i] = Math.random()
    point.randomDirection().multiplyScalar(0.75 + 0.25 * Math.random()).toArray(direction, i * 3)
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(direction, 3))
  geometry.setAttribute('burst', new BufferAttribute(burst, 1))
  geometry.setAttribute('seed', new BufferAttribute(seed, 1))

  const size = new Vector2()
  const start = new Array<number>(bursts).fill(-100)
  const uniforms = {
    time: { value: 0 },
    height: { value: 1080 },
    start: { value: start },
    power: { value: new Array<number>(bursts).fill(1) },
    origin: { value: Array.from({ length: bursts }, () => new Vector3()) },
    color: { value: Array.from({ length: bursts }, () => new Color()) },
  }
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    defines: { BURSTS: bursts },
    uniforms,
    vertexShader: /* glsl */ `
      attribute float burst;
      attribute float seed;
      uniform float time;
      uniform float height;
      uniform float start[BURSTS];
      uniform float power[BURSTS];
      uniform vec3 origin[BURSTS];
      uniform vec3 color[BURSTS];
      varying vec3 tint;
      varying float light;
      void main() {
        int i = int(burst + 0.5);
        float age = time - start[i];
        // Iskry hamują w powietrzu, a potem opadają.
        vec3 at = origin[i] + position * power[i] * (1.0 - exp(-2.4 * age)) * 0.5;
        at.y -= 0.35 * age * age * power[i] * 0.12;
        light = (1.0 - smoothstep(0.7, 1.7 + seed * 0.6, age)) * step(0.0, age);
        light *= smoothstep(0.0, 0.1, age) * 0.75 + 0.2 * light * sin(age * 30.0 + seed * 40.0);
        tint = mix(vec3(1.0), color[i], smoothstep(0.0, 0.25, age));
        vec4 view = modelViewMatrix * vec4(at, 1.0);
        gl_Position = projectionMatrix * view;
        gl_PointSize = light <= 0.0 ? 0.0
          : max(2.0, 0.045 * power[i] * projectionMatrix[1][1] * height * 0.5 / -view.z);
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 tint;
      varying float light;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        gl_FragColor = vec4(tint, light * pow(max(0.0, 1.0 - d), 1.5));
        #include <colorspace_fragment>
      }`,
  })
  const points = new Points(geometry, material)
  points.frustumCulled = false // prawdziwe położenie iskier zna tylko karta graficzna

  let next = 0
  let last = 0
  return {
    points,
    sinceLast: () => uniforms.time.value - last,
    launch({ at, color, power }: Burst) {
      last = uniforms.time.value
      start[next] = last
      uniforms.power.value[next] = power
      uniforms.origin.value[next]!.set(...at)
      uniforms.color.value[next]!.set(color)
      next = (next + 1) % bursts
    },
    clear: () => start.fill(-100),
    update(delta: number, renderer: WebGLRenderer) {
      uniforms.time.value += Math.min(delta, 0.1)
      uniforms.height.value = renderer.getDrawingBufferSize(size).y
    },
  }
}
