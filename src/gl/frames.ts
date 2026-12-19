/*
 * Whether a shader holds its frames on this device, judged from the gaps
 * between the frames it drew in its first second on screen.
 */

/** Frames skipped after any start or resume: the first ones carry the compile and the first upload. */
export const WARM_UP_FRAMES = 5
/** About a second at 60 Hz. */
export const SAMPLE_FRAMES = 45
/** The typical frame must come within 20 ms: 50 frames a second, whatever the screen's rate. */
export const MEDIAN_LIMIT_MS = 20
/** And nine in ten within 34 ms, so a steady stutter fails where one hitch doesn't. */
export const SLOW_FRAME_LIMIT_MS = 34

/** Frames no further apart than this are steady enough to ask why they are slow: 30 a second, and a little over. */
export const STEADY_LIMIT_MS = 40
/** Frames left undrawn to learn the browser's own pace. */
export const REST_FRAMES = 15

const SLOW_SHARE = 0.9
/** Paces within this of each other count as the same. */
const SAME_PACE = 1.2

export type Verdict = 'measuring' | 'holds' | 'drops'

export interface FrameMeter {
  /** True while the meter wants frames with nothing drawn in them, to time the browser by itself. */
  readonly isResting: boolean
  /** Counts a frame drawn at `now`, from `requestAnimationFrame`, and says what it has found so far. */
  tick(now: number): Verdict
  /** Drops a sample a pause cut short. The frames after it warm up again, and the gap never counts. */
  interrupt(): void
}

function at(sorted: readonly number[], share: number): number {
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))]!
}

function measure(gaps: readonly number[]) {
  const sorted = [...gaps].sort((a, b) => a - b)
  return { typical: at(sorted, 0.5), slow: at(sorted, SLOW_SHARE) }
}

/**
 * Steady frames that miss 50 a second have two causes the gaps alone can't tell apart: a drawing too
 * heavy for the device, and a browser that holds every page to 30 to save the battery. So the meter
 * rests for a few frames. If the pace stays the same without the drawing, the drawing holds.
 */
export function createFrameMeter(): FrameMeter {
  let verdict: Verdict = 'measuring'
  let last: number | null = null
  let warm = 0
  let gaps: number[] = []
  /** The typical gap while it was drawing, once the meter rests to compare. */
  let drawn: number | null = null

  const judge = (): Verdict => {
    const { typical, slow } = measure(gaps)
    if (drawn !== null) return drawn <= typical * SAME_PACE ? 'holds' : 'drops'
    if (typical <= MEDIAN_LIMIT_MS && slow <= SLOW_FRAME_LIMIT_MS) return 'holds'
    // Only a slow pace that is even can be the browser's. Quick frames with hitches among them are the drawing's.
    const isSteady = typical > MEDIAN_LIMIT_MS && slow <= Math.min(STEADY_LIMIT_MS, typical * SAME_PACE)
    if (!isSteady) return 'drops'
    drawn = typical
    warm = 0
    gaps = []
    return 'measuring'
  }

  return {
    get isResting() {
      return drawn !== null && verdict === 'measuring'
    },
    tick(now) {
      if (verdict !== 'measuring') return verdict
      const previous = last
      last = now
      if (previous === null) return verdict
      if (warm < WARM_UP_FRAMES) {
        warm += 1
        return verdict
      }
      gaps = [...gaps, now - previous]
      if (gaps.length >= (drawn === null ? SAMPLE_FRAMES : REST_FRAMES)) verdict = judge()
      return verdict
    },
    interrupt() {
      if (verdict !== 'measuring') return
      last = null
      warm = 0
      gaps = []
    },
  }
}
