import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, ShaderMaterial, Vector2 } from 'three'

/**
 * Świecące punkty z miękką poświatą: żarówki i lampki. Prawdziwa poświata (bloom) wymaga
 * kilku dodatkowych przejść po całym obrazie, a te plamki kosztują prawie nic.
 */
export function glowMaterial(color: string) {
  const size = new Vector2()
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: { time: { value: 0 }, height: { value: 1080 }, color: { value: new Color(color) } },
    vertexShader: /* glsl */ `
      attribute float size;
      attribute float phase;
      uniform float time;
      uniform float height;
      varying float light;
      void main() {
        vec4 view = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * view;
        gl_PointSize = size * projectionMatrix[1][1] * height * 0.5 / -view.z;
        // Fala światła biegnąca po żarówkach, powoli i łagodnie.
        light = 0.72 + 0.28 * sin(phase - time * 1.6);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 color;
      varying float light;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        float halo = pow(max(0.0, 1.0 - d), 2.6) * 0.55;
        float core = 1.0 - smoothstep(0.2, 0.3, d);
        gl_FragColor = vec4(mix(color, vec3(1.0), core * 0.7) * light, halo + core);
        #include <colorspace_fragment>
      }`,
  })
  return {
    material,
    /** Do onBeforeRender: wielkość punktu zależy od rozdzielczości obrazu. */
    fit: (renderer: { getDrawingBufferSize(target: Vector2): Vector2 }) => {
      material.uniforms.height!.value = renderer.getDrawingBufferSize(size).y
    },
  }
}

export function glowGeometry(points: { at: [number, number, number]; size: number; phase: number }[]) {
  const geometry = new BufferGeometry()
  const set = (name: string, data: number[], width: number) =>
    geometry.setAttribute(name, new BufferAttribute(new Float32Array(data), width))
  set('position', points.flatMap((p) => p.at), 3)
  set('size', points.map((p) => p.size), 1)
  set('phase', points.map((p) => p.phase), 1)
  return geometry
}
