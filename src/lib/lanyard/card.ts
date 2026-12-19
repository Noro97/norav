/*
 * From React Bits' Lanyard (https://reactbits.dev/components/lanyard), which the owner asked for as it
 * is (2026-12-19). MIT + Commons Clause, copyright (c) 2026 David Haz: this copy is a part of this site
 * and isn't for redistribution on its own. The notice and the full licence are in LICENSE.md beside it.
 */
const CORNER = 0.3
const WIDTH = 1.6
const HEIGHT = 2.25
export const RING_RADIUS = 0.095
export const THICKNESS = 0.018
export const BEVEL = 0.007
export const CLAMP_BODY = 0.15
export const BAND_COLUMNS = [0, 0.07, 0.93, 1]

const RING_Y = HEIGHT / 2 - 0.055

/** The card in the scene's units: upright, its slot near the top, the ring through it. */
export const CARD = {
  width: WIDTH,
  height: HEIGHT,
  radius: 0.03 + (WIDTH * 0.2 - 0.03) * CORNER,
  slot: { width: 0.34, height: 0.07, y: HEIGHT / 2 - 0.13 },
  ringY: RING_Y,
  hangY: RING_Y + RING_RADIUS,
}
