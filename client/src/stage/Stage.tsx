import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Suspense, use, useEffect, useRef, useState, type ReactNode } from 'react'
import { NeutralToneMapping, PMREMGenerator } from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { Balloons } from './Balloons.tsx'
import { CameraRig } from './CameraRig.tsx'
import { fontReady } from '../font.ts'
import { Clock } from './Clock.tsx'
import type { ScreenContent } from './drawScreen.ts'
import { Floor } from './Floor.tsx'
import { Hall } from './Hall.tsx'
import { Screen } from './Screen.tsx'
import type { Shot } from './shots.ts'
import { Sky } from './Sky.tsx'
import { COLORS, type Quality } from './theme.ts'

type Props = {
  quality: Quality
  shot: Shot
  /** Chwila wybuchu, przy którym trzęsie się kamera. */
  shakeAt?: number
  screen: ScreenContent
  /** Postęp gry od 0 do 1, czyli wskazówki zegara. */
  progress: number
  /** Wielki pokaz fajerwerków za oknami. */
  grand?: boolean
  /** Gracze i wszystko, co dzieje się na scenie. */
  children?: ReactNode
  /** Karta graficzna przestała rysować. */
  onLost?: () => void
  /** Mac nie nadąża z rysowaniem. */
  onSlow?: () => void
}

/** Najwyżej tyle wierszy obrazu rysujemy, także na telewizorze 4K. */
const LINES: Record<Quality, number> = { high: 1080, low: 720 }

/** Cała scena 3D na całe okno. */
export function Stage(props: Props) {
  const { quality, shot, shakeAt = -Infinity, screen, progress, grand = false, children, onLost, onSlow } = props
  const height = useWindowHeight()
  return (
    <Canvas
      // Wygładzania krawędzi nie da się zmienić w locie, więc nowa jakość to nowe płótno.
      key={quality}
      dpr={Math.min(window.devicePixelRatio, LINES[quality] / height)}
      gl={{ antialias: quality === 'high', powerPreference: 'high-performance', toneMapping: NeutralToneMapping }}
      camera={{ near: 0.1, far: 90 }}
    >
      <color attach="background" args={[COLORS.night]} />
      <Watch onLost={onLost} onSlow={onSlow} />
      <Suspense fallback={null}>
        <WhenFontReady>
          <Lights />
          <CameraRig shot={shot} shakeAt={shakeAt} />
          <Sky quality={quality} grand={grand} />
          <Hall />
          <Floor quality={quality} />
          <Screen content={screen} />
          <group position={[0, 7.6, -8]}>
            <Clock progress={progress} />
          </group>
          {[-1, 1].map((side) => (
            <Balloons key={side} angle={side * 0.78} radius={7.9} seed={side + 5} />
          ))}
          {children}
        </WhenFontReady>
      </Suspense>
    </Canvas>
  )
}

const SLOW_FPS = 40
const SLOW_SECONDS = 5

/** Pilnuje, czy scena działa i czy jest płynna. */
function Watch({ onLost, onSlow }: Pick<Props, 'onLost' | 'onSlow'>) {
  const canvas = useThree((state) => state.gl.domElement)
  useEffect(() => {
    if (!onLost) return
    canvas.addEventListener('webglcontextlost', onLost)
    return () => canvas.removeEventListener('webglcontextlost', onLost)
  }, [canvas, onLost])

  // Pierwsze sekundy pomijamy, bo scena dopiero się ładuje.
  const sample = useRef({ time: -3, frames: 0 })
  useFrame((_, delta) => {
    const now = sample.current
    // Długa przerwa to ukryte okno, a nie wolny Mac.
    if (delta > 1) {
      now.time = 0
      now.frames = 0
      return
    }
    now.time += delta
    if (now.time > 0) now.frames++
    if (now.time < SLOW_SECONDS) return
    if (now.frames / now.time < SLOW_FPS) onSlow?.()
    now.time = 0
    now.frames = 0
  })
  return null
}

function WhenFontReady({ children }: { children: ReactNode }) {
  use(fontReady)
  return children
}

function Lights() {
  const gl = useThree((state) => state.gl)
  const scene = useThree((state) => state.scene)
  // Odbicia na balonach i oczach. Otoczenie powstaje w kodzie, nic się nie pobiera.
  useEffect(() => {
    const generator = new PMREMGenerator(gl)
    const room = generator.fromScene(new RoomEnvironment(), 0.04)
    scene.environment = room.texture
    scene.environmentIntensity = 0.4
    return () => {
      scene.environment = null
      room.dispose()
      generator.dispose()
    }
  }, [gl, scene])

  return (
    <>
      <hemisphereLight args={['#cdd8ff', '#5a3010', 0.9]} />
      <directionalLight position={[2.5, 7, 8]} intensity={2.1} color="#fff0d8" />
      {/* Światło zza pleców oddziela ludziki od drewnianej ściany. */}
      <directionalLight position={[-3, 6, -9]} intensity={1.6} color="#7f9bff" />
    </>
  )
}

function useWindowHeight() {
  const [height, setHeight] = useState(window.innerHeight)
  useEffect(() => {
    const update = () => setHeight(window.innerHeight)
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [])
  return height
}
