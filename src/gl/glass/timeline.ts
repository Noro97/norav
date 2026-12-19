/*
 * The motion of zanwei/glass-icon-reveal ((c) 2026 Zanwei Guo, LICENSE.md beside this file), cut to what
 * the Creative Lab logo uses. A moment in seconds becomes the numbers the shader draws. Every channel is
 * one spring, or two that overlap, so its speed never jumps.
 */

/** The glass, from measurements of the reference: how it bends light, and how long it stays. */
export const GLASS = {
  /** The logo's width as a share of the tile's. */
  logo: 0.86,
  bevel: 0.2,
  /** The tile's superellipse: 2 is a circle. */
  corner: 4.8,
  startSize: 0.2,
  startZoom: 2.2,
  drift: 0.08,
  growth: 0.34,
  ripple: 0.8,
} as const

/** Seconds: the still logo blurs away, the glass holds the logo, and everything comes to rest. */
export const OUTRO = 0.35
export const HOLD = 1.25
export const END = HOLD + 1.5

/** The logo's width at rest as a share of the tile's: the glass sinks a little as it settles. */
const SINK = 0.045
export const LOGO_AT_REST = GLASS.logo * (1 - SINK)

export interface Frame {
  plateScale: number
  shapeN: number
  optics: number
  plateAlpha: number
  logoHalf: number
  bold: number
  haze: number
  frost: number
  dome: number
  drop: number
  ripple: readonly [radius: number, strength: number]
  bare: number
  reach: number
  cornerOn: number
  dissolve: number
  bevel: number
}

const clamp = (value: number) => Math.min(1, Math.max(0, value))
const mix = (from: number, to: number, share: number) => from + (to - from) * share
const smooth = (from: number, to: number, value: number) => {
  const share = clamp((value - from) / (to - from))
  return share * share * (3 - 2 * share)
}

/** A spring let go at 0, on its way to 1 with no overshoot. `response` is its undamped period in seconds. */
export function spring(time: number, response: number): number {
  if (time <= 0) return 0
  const pace = ((2 * Math.PI) / response) * time
  return 1 - Math.exp(-pace) * (1 + pace)
}

/** When the droplet has grown this share of the way. */
function timeToGrow(share: number): number {
  let low = 0
  let high = 3
  for (let step = 0; step < 40; step++) {
    const middle = (low + high) / 2
    if (spring(middle, GLASS.growth) < share) low = middle
    else high = middle
  }
  return high - 0.01
}

const LANDS = timeToGrow(0.85)
const SPREADS = timeToGrow(0.92)

/**
 * The frame at `time`. Below 0 the standing logo blurs away, over `OUTRO`. From 0 a droplet swells over
 * it, lands, spreads into a tile of thick glass that bends the logo at its rim, holds it, and lets go.
 */
export function frameAt(time: number): Frame {
  if (time < 0) return { ...frameAt(END), ...leaving(clamp(1 + time / OUTRO)) }

  const grow = spring(time + 0.01, GLASS.growth)
  const morph = spring(time - SPREADS, 0.3)
  // The droplet's own look, milky with a bright rim, gives way to clear glass as it spreads.
  const drop = 1 - smooth(0.05, 1, morph)
  const zoom = spring(time, 0.7)
  const settle = spring(time - 0.4, 1.6)
  const release = spring(time - HOLD - 0.05, 0.5)
  // While the droplet curves all over, its whole edge is curved glass; the band narrows to the tile's bevel.
  const band = mix(GLASS.bevel, 0.4, drop)
  const plateScale = mix(GLASS.startSize, 1, grow) * (1 + GLASS.drift * spring(time - 0.25, 1.5)) * (1 + 0.14 * release)
  return {
    plateScale,
    shapeN: mix(2, GLASS.corner, morph),
    optics: 1 - smooth(0.55, 1, release),
    plateAlpha: smooth(0, 0.06, time) * (1 - smooth(0.45, 1, release)),
    logoHalf: GLASS.logo * (1 + (GLASS.startZoom - 1) * (1 - zoom)) * (1 - SINK * settle),
    bold: 0.015 * (1 - zoom),
    haze: 0.05 * (1 - smooth(0.3, 0.95, grow)),
    frost: 1 - smooth(0.5, 0.95, grow),
    dome: 0.15 * (1 - smooth(0.4, 0.95, grow)),
    drop,
    ripple: [
      1 + 0.9 * Math.max(0, time - LANDS),
      GLASS.ripple * smooth(LANDS, LANDS + 0.06, time) * Math.exp(-Math.max(0, time - LANDS) / 0.5),
    ],
    bare: smooth(HOLD - 0.2, HOLD, time),
    reach: band * plateScale,
    cornerOn: smooth(0.35, 1, morph),
    dissolve: release,
    bevel: band * (1 - release),
  }
}

/** The standing logo on its way out, from 0 to 1: it blurs, shrinks a little and is gone. */
function leaving(share: number): Partial<Frame> {
  const eased = smooth(0, 1, share)
  return { bare: 1 - eased, haze: 0.03 * eased, logoHalf: LOGO_AT_REST * (1 - 0.06 * eased), plateAlpha: 0 }
}
