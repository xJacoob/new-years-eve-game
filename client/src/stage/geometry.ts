import { ExtrudeGeometry, Path, PlaneGeometry, Shape } from 'three'

/** Prostokąt wygięty w łuk wokół środka sceny, przodem do środka. */
export function curvedPlane(radius: number, halfAngle: number, bottom: number, top: number) {
  const geometry = new PlaneGeometry(2 * halfAngle, top - bottom, 48, 1)
  const position = geometry.attributes.position!
  for (let i = 0; i < position.count; i++) {
    const angle = position.getX(i)
    position.setXYZ(
      i,
      Math.sin(angle) * radius,
      position.getY(i) + (top + bottom) / 2,
      -Math.cos(angle) * radius,
    )
  }
  geometry.computeVertexNormals()
  return geometry
}

export function roundedRect(width: number, height: number, radius: number) {
  const x = width / 2
  const y = height / 2
  const shape = new Shape()
  shape.moveTo(-x + radius, -y)
  shape.lineTo(x - radius, -y).quadraticCurveTo(x, -y, x, -y + radius)
  shape.lineTo(x, y - radius).quadraticCurveTo(x, y, x - radius, y)
  shape.lineTo(-x + radius, y).quadraticCurveTo(-x, y, -x, y - radius)
  shape.lineTo(-x, -y + radius).quadraticCurveTo(-x, -y, -x + radius, -y)
  return shape
}

/** Kontur okna: prostokąt zakończony półkolem. Punkt (0, bottom) to środek dolnej krawędzi. */
export function arch<T extends Path>(width: number, height: number, bottom: number, path: T) {
  const r = width / 2
  path.moveTo(-r, bottom)
  path.lineTo(r, bottom)
  path.lineTo(r, bottom + height - r)
  path.absarc(0, bottom + height - r, r, 0, Math.PI, false)
  path.lineTo(-r, bottom)
  return path
}

/** Listwa biegnąca po konturze okna. */
export function archFrame(width: number, height: number, bottom: number, thickness: number) {
  const outer = arch(width + 2 * thickness, height + 2 * thickness, bottom - thickness, new Shape())
  outer.holes.push(arch(width, height, bottom, new Path()))
  return new ExtrudeGeometry(outer, { depth: 0.08, bevelEnabled: false, curveSegments: 24 })
}

/** Fragment pierścienia o danej wysokości, np. stopień trybun. Kąt 0 to przód sceny. */
export function arcBlock(inner: number, outer: number, height: number, from: number, to: number) {
  const shape = new Shape()
  shape.absarc(0, 0, outer, from, to, false)
  shape.absarc(0, 0, inner, to, from, true)
  const geometry = new ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: false,
    curveSegments: 48,
  })
  geometry.rotateX(-Math.PI / 2)
  geometry.rotateY(-Math.PI / 2)
  return geometry
}
