/*
 * What the radar's drawing and its shader share, so one lies exactly over the other. Lengths are in
 * the scope's own radius, and angles clockwise from the top, as React Bits' Radar has them.
 */

/** The scope's radius, as a share of half its box. The bezel and its glow fade out in what is left. */
export const SCALE = 0.86
export const RINGS = 6
export const SPOKES = 12
export const BEZEL = 1.065
export const HUB = 0.022
/** Where the sweep stands in the drawing, and where the shader takes it on from. */
export const SWEEP_START = (50 / 180) * Math.PI
/** The afterglow's e-fold, in radians: the component's `trail` of 0.35. */
export const TRAIL = 0.35 * Math.PI
