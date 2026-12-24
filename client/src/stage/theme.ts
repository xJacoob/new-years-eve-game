// Kolory i wymiary wspólne dla całej sceny. Jednostką są metry.

export const COLORS = {
  night: '#070d2b',
  navy: '#14206a',
  screen: '#1433c4',
  wood: '#6b3a1e',
  gold: '#e9a92f',
  bulb: '#ffe3a3',
  white: '#fff8e7',
}

/** Środek sceny to punkt (0, 0, 0). Kamera stoi z przodu (z dodatnie), ekran jest z tyłu. */
export const STAGE_RADIUS = 7.4
export const WALL_RADIUS = 8.4

/** Warstwa rzeczy, które nie odbijają się w podłodze. Mniej rysowania. */
export const NO_REFLECTION = 1

export type Quality = 'high' | 'low'

/** Punkt na łuku za sceną. Kąt 0 to środek, dodatni idzie w prawo. */
export const onArc = (radius: number, angle: number, y = 0): [number, number, number] => [
  Math.sin(angle) * radius,
  y,
  -Math.cos(angle) * radius,
]
