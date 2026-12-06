/**
 * The hero's systems stack, in its viewBox's units. The drawing and its motion
 * both read this, so the request lands where the planes are.
 *
 * Four planes at 2:1, the way isometric drawings flatten a square. Each covers
 * the back of the one below, so what shows of a lower plane is the strip in
 * front of the plane above, and that strip is where the request lands.
 */
export const STACK = {
  width: 240,
  height: 260,
  /** The vertical through every plane's centre. */
  x: 120,
  /** The middle of the stack at rest. */
  y: 130,
  halfWidth: 100,
  halfDepth: 50,
  thickness: 6,
  planes: 4,
  /** Between plane centres at rest. */
  gap: 30,
  /** How much further apart each pair of neighbours goes when the stack parts. */
  part: 14,
  /** How far inside a plane's front corner the request lands. */
  inset: 8,
} as const

const fromMiddle = (plane: number) => plane - (STACK.planes - 1) / 2

/** Plane `plane`'s centre at rest, 0 being the top. */
export const planeY = (plane: number) => STACK.y + fromMiddle(plane) * STACK.gap

/** How far a plane moves when the stack parts: the outer ones most, evenly about the middle. */
export const partOffset = (plane: number) => fromMiddle(plane) * STACK.part

/** Where the request lands on a plane: on the strip of it that shows in front of the plane above. */
export const landingY = (plane: number) => planeY(plane) + STACK.halfDepth - STACK.inset

/** Where the request appears, and where it ends: one step above its first landing. */
export const startY = landingY(0) - STACK.gap
