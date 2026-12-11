import { motion } from '@norav/design-tokens'
import type { Pace } from '../kit/schedule'
import type { DiagramSpec, ScenarioSpec } from '../kit/types'

const { instant, base } = motion.duration

/** About how long a row's run lasts: long enough to follow, short enough for a pointer passing over. */
const RUN = 1800
/** The most a leg and the rest after it take, so a run of few stops doesn't crawl. */
const LONGEST_LEG = base + instant
/** How much of a leg's time the packet travels; it rests on the stop for the rest. */
const TRAVEL = 0.8

/**
 * The run a row shows: the longest of those that end well, since a row says
 * how the system works, and its case study is where it fails. Nothing when
 * every run is refused or lost.
 */
export function mainRun(spec: DiagramSpec): ScenarioSpec | undefined {
  return spec.scenarios
    .filter((scenario) => !scenario.refused && !scenario.down)
    .reduce<ScenarioSpec | undefined>((longest, scenario) => (scenario.stops.length > (longest?.stops.length ?? 0) ? scenario : longest), undefined)
}

/** A pace that runs the whole of `scenario` in about `RUN`, however many stops it has. */
export function schematicPace(scenario: ScenarioSpec): Pace {
  const legs = scenario.stops.length - 1 + Math.max((scenario.resume?.length ?? 0) - 1, 0)
  const each = Math.min(LONGEST_LEG, RUN / Math.max(legs, 1))
  return { leg: Math.round(each * TRAVEL), beat: Math.round(each * (1 - TRAVEL)) }
}
