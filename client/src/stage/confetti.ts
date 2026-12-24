import {
  BufferAttribute,
  BufferGeometry,
  Color,
  Points,
  ShaderMaterial,
  Vector2,
  Vector3,
  type WebGLRenderer,
} from 'three'

const PAPER = ['#e9a92f', '#fff8e7', '#e5383b', '#2492e0', '#f060ab', '#23a052', '#b4dc35']

/** Wystrzały konfetti rysowane jednym poleceniem. Ruch papierków liczy karta graficzna. */
export function createConfetti(bursts: number, papers: number) {
  const total = bursts * papers
  const data = { position: 3, burst: 1, seed: 1, color: 3 }
  const arrays = Object.fromEntries(
    Object.entries(data).map(([name, width]) => [name, new Float32Array(total * width)]),
  ) as Record<keyof typeof data, Float32Array>
  const direction = new Vector3()
  const color = new Color()
  for (let i = 0; i < total; i++) {
    direction.randomDirection()
    direction.y = Math.abs(direction.y) * 1.3 + 0.35 // stożek w górę
    direction.multiplyScalar(0.35 + 0.65 * Math.random()).toArray(arrays.position, i * 3)
    arrays.burst[i] = Math.floor(i / papers)
    arrays.seed[i] = Math.random()
    color.set(PAPER[i % PAPER.length]!).toArray(arrays.color, i * 3)
  }
  const geometry = new BufferGeometry()
  for (const [name, width] of Object.entries(data)) {
    geometry.setAttribute(
      name === 'color' ? 'paper' : name,
      new BufferAttribute(arrays[name as keyof typeof data], width),
    )
  }
  const uniforms = {
    time: { value: 0 },
    height: { value: 1080 },
    start: { value: new Array<number>(bursts).fill(-100) },
    origin: { value: Array.from({ length: bursts }, () => new Vector3()) },
    power: { value: new Array<number>(bursts).fill(1) },
  }
  const material = new ShaderMaterial({
    transparent: true,
    defines: { BURSTS: bursts },
    uniforms,
    vertexShader: /* glsl */ `
      attribute float burst;
      attribute float seed;
      attribute vec3 paper;
      uniform float time;
      uniform float height;
      uniform float start[BURSTS];
      uniform float power[BURSTS];
      uniform vec3 origin[BURSTS];
      varying vec3 tint;
      varying float flip;
      varying float alpha;
      void main() {
        int i = int(burst + 0.5);
        float age = time - start[i];
        // Szybki wystrzał, hamowanie i powolne opadanie z kołysaniem.
        vec3 at = origin[i] + position * power[i] * (1.0 - exp(-3.0 * age));
        at.y -= (0.55 + seed * 0.5) * max(0.0, age - 0.25);
        at.x += sin(age * (2.0 + seed * 2.0) + seed * 40.0) * 0.16 * min(age, 1.0);
        at.y = max(at.y, 0.03);
        flip = cos(age * (6.0 + seed * 9.0) + seed * 30.0);
        alpha = step(0.0, age) * (1.0 - smoothstep(4.0, 5.5, age));
        tint = paper * (0.75 + 0.25 * abs(flip));
        vec4 view = modelViewMatrix * vec4(at, 1.0);
        gl_Position = projectionMatrix * view;
        gl_PointSize = alpha <= 0.0 ? 0.0 : (0.1 + seed * 0.05) * projectionMatrix[1][1] * height * 0.5 / -view.z;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 tint;
      varying float flip;
      varying float alpha;
      void main() {
        // Papierek obraca się w locie, więc raz jest szeroki, a raz cienki.
        vec2 p = gl_PointCoord - 0.5;
        if (abs(p.y) > 0.36 * abs(flip) + 0.05 || abs(p.x) > 0.3) discard;
        gl_FragColor = vec4(tint, alpha);
        #include <colorspace_fragment>
      }`,
  })
  const points = new Points(geometry, material)
  points.frustumCulled = false
  const size = new Vector2()
  let next = 0
  return {
    points,
    fire(at: [number, number, number], power: number) {
      uniforms.start.value[next] = uniforms.time.value
      uniforms.power.value[next] = power
      uniforms.origin.value[next]!.set(...at)
      next = (next + 1) % bursts
    },
    clear: () => uniforms.start.value.fill(-100),
    update(delta: number, renderer: WebGLRenderer) {
      uniforms.time.value += Math.min(delta, 0.1)
      uniforms.height.value = renderer.getDrawingBufferSize(size).y
    },
  }
}
