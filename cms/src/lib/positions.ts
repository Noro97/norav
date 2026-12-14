const STEP = 1000

/**
 * Where a new block or row goes, as a position among its neighbours: after a given one
 * (halfway to the next), before the first, or after the last.
 */
export function placeAmong(
  bounds: { first: string | null; last: string | null; anchor: string | null; next: string | null } | undefined,
  where: 'after' | 'start' | 'end',
): number {
  const first = bounds?.first ? Number(bounds.first) : null
  const last = bounds?.last ? Number(bounds.last) : null
  if (where === 'start') return first === null ? STEP : first - STEP
  if (where === 'after' && bounds?.anchor) {
    const anchor = Number(bounds.anchor)
    return bounds.next ? (anchor + Number(bounds.next)) / 2 : anchor + STEP
  }
  return last === null ? STEP : last + STEP
}
