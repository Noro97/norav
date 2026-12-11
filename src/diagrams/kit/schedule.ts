import { motion } from '@norav/design-tokens'
import { last, layout, stoppedAt, ways, type LayoutName } from './layout'
import type { DiagramSpec, Point, ScenarioSpec } from './types'

const { instant, quick, base } = motion.duration
const EASE = motion.easing.arrive
const LINEAR = motion.easing.linear

const distance = (a: Point, b: Point) => Math.abs(b.x - a.x) + Math.abs(b.y - a.y)
const at = (point: Point) => `translate(${point.x}px, ${point.y}px)`

export interface Visit {
  part: string
  at: number
}

/** How long a run takes: each leg between two stops, and the beat the packet rests on a stop. */
export interface Pace {
  leg: number
  beat: number
}

/** A part's outline lights as the packet lands on it and fades after, unless the run keeps it lit. */
export function glowFrames(times: number[], total: number, kept: boolean): Keyframe[] {
  const frames: Keyframe[] = [{ offset: 0, opacity: 0 }]
  let litUntil = 0
  times.forEach((time, index) => {
    const from = Math.max(time - instant, 0)
    // A visit that comes before the last has faded keeps the part lit through
    // to it, rather than send the offsets back, which Web Animations refuses.
    if (from >= litUntil) frames.push({ offset: from / total, opacity: 0, easing: EASE })
    else frames.pop()
    frames.push({ offset: time / total, opacity: 1 })
    litUntil = Math.min(time + base, total)
    if (!(kept && index === times.length - 1)) frames.push({ offset: litUntil / total, opacity: 0 })
  })
  frames.push({ offset: 1, opacity: kept ? 1 : 0 })
  return frames
}

/** A case study's diagram, which a reader asks to run and watches. */
export const FULL_PACE: Pace = { leg: base, beat: instant }

/**
 * A run in time: the packet's way through every stop, one `leg` each at one
 * pace within it, with a `beat` on each stop, and when it lands on each part.
 * Lines are drawn square, so a leg's length is its turns' sum.
 *
 * A packet refused, or sent to a step that is down, is stopped at the border
 * it arrives through. When something else carries a lost run on, the packet
 * fades there and shows again where the run resumes. `lost` is when the first
 * walk ends, which is when a cross shows.
 */
export function schedule(spec: DiagramSpec, layoutName: LayoutName, scenario: ScenarioSpec, pace: Pace = FULL_PACE) {
  const paths = ways(spec, layout(spec, layoutName))
  const way = (from: string, to: string, short = false) => {
    const path = paths[`${from}>${to}`]!
    return short ? stoppedAt(spec, path, to) : path
  }
  const timed: { time: number; frame: Keyframe }[] = []
  const visits: Visit[] = []
  let time = 0
  let resting: Point = { x: 0, y: 0 }

  const walk = (stops: readonly string[], stopped = false) => {
    resting = way(stops[0]!, stops[1]!)[0]!
    timed.push({ time, frame: { transform: at(resting), opacity: 0, easing: EASE } })
    time += pace.beat
    timed.push({ time, frame: { transform: at(resting), opacity: 1, easing: LINEAR } })
    visits.push({ part: stops[0]!, at: time })
    stops.slice(1).forEach((stop, index) => {
      const leg = way(stops[index]!, stop, stopped && index === stops.length - 2)
      const length = leg.slice(1).reduce((sum, point, step) => sum + distance(leg[step]!, point), 0) || 1
      let walked = 0
      leg.slice(1).forEach((point, step) => {
        walked += distance(leg[step]!, point)
        timed.push({ time: time + (pace.leg * walked) / length, frame: { transform: at(point), opacity: 1, easing: LINEAR } })
      })
      time += pace.leg
      visits.push({ part: stop, at: time })
      resting = last(leg)!
      time += pace.beat
      timed.push({ time, frame: { transform: at(resting), opacity: 1, easing: EASE } })
    })
  }

  walk(scenario.stops, Boolean(scenario.refused || scenario.down))
  const lost = time
  if (scenario.resume) {
    time += quick
    timed.push({ time, frame: { transform: at(resting), opacity: 0 } })
    time += pace.beat
    walk(scenario.resume)
  }
  const total = time + quick
  timed.push({ time: total, frame: { transform: at(resting), opacity: 0 } })
  const frames = timed.map(({ time: when, frame }): Keyframe => ({ ...frame, offset: when / total }))
  return { frames, visits, total, lost }
}
