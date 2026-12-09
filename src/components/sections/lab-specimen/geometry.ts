/**
 * The Lab specimen, from the plate prompt (docs/plan/asset-prompts.md, 3.2 A):
 * five clear-glass vessels of different heights, joined in sequence by one
 * copper wire. The wire enters and leaves the first four and comes to rest on
 * the rim of the fifth, which stays empty: room for the next exhibit.
 *
 * The poster draws it and the shader raymarches it from these numbers, so the
 * canvas lands on the drawing. World units: x across, y up from the ground
 * the vessels stand on, z towards the viewer. The camera is orthographic and
 * looks down by `TILT`, so a rim is an ellipse `radius * TILT.sin` tall.
 */

export interface Vessel {
  /** The centre of its base, across. */
  x: number
  height: number
  radius: number
}

export type Point = readonly [x: number, y: number]
/** A cubic Bézier: start, two controls, end. */
export type Curve = readonly [Point, Point, Point, Point]

/** The drawing's box: the SVG's viewBox, and the area the shader maps the canvas onto. */
export const ART = { width: 600, height: 400, ground: 330 } as const

export const TILT = { sin: 0.25, cos: Math.sqrt(1 - 0.25 ** 2) } as const

/** Wall and base thickness: thin glass, a thicker foot. */
export const GLASS = { wall: 2.5, base: 7 } as const
/** The wire's radius, and how far it bows above the taller rim it spans. */
export const WIRE_RADIUS = 1.6
const ARCH = 36

const SPACING = 104
const RADIUS = 32
const HEIGHTS = [150, 228, 118, 192, 136] as const

export const VESSELS: readonly Vessel[] = HEIGHTS.map((height, index) => ({
  x: (index - 2) * SPACING,
  height,
  radius: RADIUS,
}))

/** Just inside the lip, where the wire goes over it. */
const lip = ({ x, height, radius }: Vessel, side: -1 | 1): Point => [x + side * (radius - 4), height + 1.5]

/** Down into a vessel and back up the other side, clear of its foot. */
function through(vessel: Vessel): Curve {
  const entry = lip(vessel, -1)
  const exit = lip(vessel, 1)
  const low = GLASS.base + 4
  return [entry, [entry[0], low], [exit[0], low], exit]
}

/** From one vessel's lip over to the next's, bowing above the taller. */
function over(from: Point, to: Point): Curve {
  const top = Math.max(from[1], to[1]) + ARCH
  return [from, [from[0], top], [to[0], top], to]
}

/** It rises from the ground on the left, threads the first four, and rests on the fifth's rim. */
function wire(): Curve[] {
  const wired = VESSELS.slice(0, 4)
  const first = VESSELS[0]!
  const last = VESSELS[4]!
  const start: Point = [first.x - first.radius - 24, 0]
  const entry = lip(first, -1)
  const rise: Curve = [start, [start[0] + 4, first.height * 0.75], [entry[0] - 10, first.height + ARCH], entry]
  return [
    rise,
    ...wired.flatMap((vessel, index) => {
      const next = VESSELS[index + 1]!
      const landing: Point = index === wired.length - 1 ? [last.x - last.radius, last.height] : lip(next, -1)
      return [through(vessel), over(lip(vessel, 1), landing)]
    }),
  ]
}

/** The wire, as one run of cubic curves end to end. */
export const WIRE: readonly Curve[] = wire()

// Fewer and the bottom of each loop shows as a point.
const STEPS_PER_CURVE = 10

function pointOn([a, b, c, d]: Curve, t: number): Point {
  const u = 1 - t
  const [w0, w1, w2, w3] = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t]
  return [w0 * a[0] + w1 * b[0] + w2 * c[0] + w3 * d[0], w0 * a[1] + w1 * b[1] + w2 * c[1] + w3 * d[1]]
}

/** The wire as straight pieces `[x1, y1, x2, y2]`, for a shader to measure its distance to. */
export function wireSegments(curves: readonly Curve[] = WIRE): (readonly [number, number, number, number])[] {
  return curves.flatMap((curve) =>
    Array.from({ length: STEPS_PER_CURVE }, (_, step) => {
      const [x1, y1] = pointOn(curve, step / STEPS_PER_CURVE)
      const [x2, y2] = pointOn(curve, (step + 1) / STEPS_PER_CURVE)
      return [x1, y1, x2, y2] as const
    }),
  )
}

/** Where a world point lands in the drawing's box: the camera looks down by `TILT`. */
export function toArt(x: number, y: number, z = 0): Point {
  return [ART.width / 2 + x, ART.ground - y * TILT.cos + z * TILT.sin]
}
