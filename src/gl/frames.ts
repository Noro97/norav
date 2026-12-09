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

const SLOW_SHARE = 0.9

export type Verdict = 'measuring' | 'holds' | 'drops'

export interface FrameMeter {
  /** Counts a frame drawn at `now`, from `requestAnimationFrame`, and says what it has found so far. */
  tick(now: number): Verdict
  /** Drops a sample a pause cut short. The frames after it warm up again, and the gap never counts. */
  interrupt(): void
}

function at(sorted: readonly number[], share: number): number {
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))]!
}

export function judge(gaps: readonly number[]): Exclude<Verdict, 'measuring'> {
  const sorted = [...gaps].sort((a, b) => a - b)
  const holds = at(sorted, 0.5) <= MEDIAN_LIMIT_MS && at(sorted, SLOW_SHARE) <= SLOW_FRAME_LIMIT_MS
  return holds ? 'holds' : 'drops'
}

export function createFrameMeter(): FrameMeter {
  let verdict: Verdict = 'measuring'
  let last: number | null = null
  let warm = 0
  let gaps: number[] = []

  return {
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
      if (gaps.length >= SAMPLE_FRAMES) verdict = judge(gaps)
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
