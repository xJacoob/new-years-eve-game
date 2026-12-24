import { useEffect, useMemo } from 'react'
import { CircleGeometry, type ShaderMaterial, type Texture } from 'three'
import { Reflector } from 'three/examples/jsm/objects/Reflector.js'
import { font, paint, seeded, toTexture } from './canvas.ts'
import { COLORS, STAGE_RADIUS, type Quality } from './theme.ts'

/** Lśniąca podłoga z tarczą zegara. W niskiej jakości bez odbicia. */
export function Floor({ quality }: { quality: Quality }) {
  const map = useMemo(() => toTexture(paint(2048, 2048, drawClockFace)), [])
  const reflector = useMemo(() => (quality === 'high' ? mirrorFloor(map) : null), [quality, map])
  useEffect(() => () => reflector?.dispose(), [reflector])

  if (reflector) return <primitive object={reflector} />
  return (
    <mesh rotation-x={-Math.PI / 2}>
      <circleGeometry args={[STAGE_RADIUS, 96]} />
      <meshBasicMaterial map={map} />
    </mesh>
  )
}

/** Reflector rysuje scenę drugi raz, odbitą, do mniejszego obrazka. My go rozmywamy. */
function mirrorFloor(map: Texture) {
  const floor = new Reflector(new CircleGeometry(STAGE_RADIUS, 96), {
    textureWidth: 960,
    textureHeight: 540,
    multisample: 0,
    clipBias: 0.001,
    shader: {
      name: 'Podłoga',
      uniforms: {
        color: { value: null },
        tDiffuse: { value: null },
        textureMatrix: { value: null },
        map: { value: null },
      },
      vertexShader: /* glsl */ `
        uniform mat4 textureMatrix;
        varying vec4 mirrorUv;
        varying vec2 mapUv;
        varying vec3 toCamera;
        void main() {
          mapUv = uv;
          mirrorUv = textureMatrix * vec4(position, 1.0);
          toCamera = cameraPosition - (modelMatrix * vec4(position, 1.0)).xyz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D tDiffuse;
        uniform sampler2D map;
        varying vec4 mirrorUv;
        varying vec2 mapUv;
        varying vec3 toCamera;
        void main() {
          vec2 at = mirrorUv.xy / mirrorUv.w;
          vec3 mirror = vec3(0.0);
          float sum = 0.0;
          // Rozmycie głównie w pionie, jak na wypolerowanym parkiecie.
          for (int y = -3; y <= 3; y++) {
            for (int x = -1; x <= 1; x++) {
              float weight = 1.0 / (1.0 + float(x * x + y * y) * 0.35);
              mirror += min(texture2D(tDiffuse, at + vec2(float(x) * 0.0011, float(y) * 0.0024)).rgb, 1.5) * weight;
              sum += weight;
            }
          }
          mirror /= sum;
          // Im płaskiej patrzymy, tym mocniej podłoga odbija.
          float flatness = 1.0 - normalize(toCamera).y;
          gl_FragColor = vec4(texture2D(map, mapUv).rgb + mirror * mix(0.12, 0.55, flatness), 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    },
  })
  ;(floor.material as ShaderMaterial).uniforms.map!.value = map
  floor.rotation.x = -Math.PI / 2
  return floor
}

const ROMAN = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI']

function drawClockFace(ctx: CanvasRenderingContext2D, size: number) {
  const c = size / 2
  const background = ctx.createRadialGradient(c, c, 0, c, c, c)
  background.addColorStop(0, '#2a1a1c')
  background.addColorStop(0.62, '#1a1220')
  background.addColorStop(1, '#0b0f2c')
  ctx.fillStyle = background
  ctx.fillRect(0, 0, size, size)

  ctx.translate(c, c)
  // Klepki rozchodzące się od środka.
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)'
  ctx.lineWidth = 3
  for (let i = 0; i < 48; i++) {
    ctx.rotate(Math.PI / 24)
    line(ctx, c * 0.3, c * 0.98)
  }

  ctx.strokeStyle = COLORS.gold
  for (const [radius, width] of [[0.975, 16], [0.94, 4], [0.7, 6], [0.3, 6], [0.27, 3]] as const) {
    ctx.lineWidth = width
    ctx.beginPath()
    ctx.arc(0, 0, c * radius, 0, Math.PI * 2)
    ctx.stroke()
  }
  for (let minute = 0; minute < 60; minute++) {
    ctx.lineWidth = minute % 5 ? 4 : 12
    line(ctx, c * (minute % 5 ? 0.9 : 0.87), c * 0.94)
    ctx.rotate(Math.PI / 30)
  }
  ctx.fillStyle = COLORS.gold
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = font(150, 700)
  for (const numeral of ROMAN) {
    ctx.fillText(numeral, 0, -c * 0.785)
    ctx.rotate(Math.PI / 6)
  }

  // Garść konfetti, gęściej przy brzegu.
  const random = seeded(7)
  const colors = [COLORS.gold, COLORS.white, '#e5383b', '#3ba7f0', '#ee5ba8', '#2fa84f']
  for (let i = 0; i < 420; i++) {
    ctx.save()
    ctx.rotate(random() * Math.PI * 2)
    ctx.translate(c * (0.35 + 0.62 * Math.sqrt(random())), 0)
    ctx.rotate(random() * Math.PI)
    ctx.fillStyle = colors[Math.floor(random() * colors.length)]!
    ctx.fillRect(0, 0, 13, 6)
    ctx.restore()
  }
}

/** Kreska od środka w górę, między podanymi odległościami. */
function line(ctx: CanvasRenderingContext2D, from: number, to: number) {
  ctx.beginPath()
  ctx.moveTo(0, -from)
  ctx.lineTo(0, -to)
  ctx.stroke()
}
