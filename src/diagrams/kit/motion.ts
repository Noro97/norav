import { motion } from '@norav/design-tokens'
import type { MotionHandle, MotionMode } from '@/motion/types'
import { diagramFor } from '../registry'
import { last, layout, ways, type LayoutName } from './layout'
import type { DiagramSpec, Point, ScenarioSpec } from './types'

const { instant, quick, base } = motion.duration
const EASE = motion.easing.arrive
const LINEAR = motion.easing.linear

/** How far a system that is down fades under its cut. */
const CUT = 0.7

const STILL: MotionHandle = { play() {}, pause() {}, stop() {} }

/** The drawing the reader sees. Both layouts are in the page, and the stylesheet hides one. */
function shown(root: Element): SVGSVGElement | undefined {
  const drawings = [...root.querySelectorAll<SVGSVGElement>('svg[data-drawing]')]
  return drawings.find((svg) => getComputedStyle(svg).display !== 'none') ?? drawings[0]
}

const distance = (a: Point, b: Point) => Math.abs(b.x - a.x) + Math.abs(b.y - a.y)
const at = (point: Point) => `translate(${point.x}px, ${point.y}px)`

interface Visit {
  part: string
  at: number
}

/**
 * A run in time: the packet's way through every stop, one `base` a leg at one
 * pace within it, with an `instant` beat on each stop, and when it lands on
 * each part. Lines are drawn square, so a leg's length is its turns' sum.
 */
function schedule(spec: DiagramSpec, layoutName: LayoutName, scenario: ScenarioSpec) {
  const paths = ways(spec, layout(spec, layoutName))
  const first = scenario.stops[0]!
  const origin = paths[`${first}>${scenario.stops[1]}`]![0]!
  const timed: { time: number; frame: Keyframe }[] = [{ time: instant, frame: { transform: at(origin), opacity: 1, easing: LINEAR } }]
  const visits: Visit[] = [{ part: first, at: instant }]
  let time = instant
  let resting = origin

  scenario.stops.slice(1).forEach((stop, index) => {
    const way = paths[`${scenario.stops[index]}>${stop}`]!
    const length = way.slice(1).reduce((sum, point, step) => sum + distance(way[step]!, point), 0) || 1
    let walked = 0
    way.slice(1).forEach((point, step) => {
      walked += distance(way[step]!, point)
      timed.push({ time: time + (base * walked) / length, frame: { transform: at(point), opacity: 1, easing: LINEAR } })
    })
    time += base
    visits.push({ part: stop, at: time })
    resting = last(way)!
    time += instant
    timed.push({ time, frame: { transform: at(resting), opacity: 1, easing: EASE } })
  })

  const total = time + quick
  timed.push({ time: total, frame: { transform: at(resting), opacity: 0 } })
  const frames: Keyframe[] = [
    { offset: 0, transform: at(origin), opacity: 0, easing: EASE },
    ...timed.map(({ time: when, frame }) => ({ ...frame, offset: when / total })),
  ]
  return { frames, visits, total }
}

/** A part's outline lights as the packet lands on it and fades after, unless the run keeps it lit. */
function glowFrames(times: number[], total: number, kept: boolean): Keyframe[] {
  const frames: Keyframe[] = [{ offset: 0, opacity: 0 }]
  times.forEach((time, index) => {
    frames.push({ offset: Math.max(time - instant, 0) / total, opacity: 0, easing: EASE }, { offset: time / total, opacity: 1 })
    if (!(kept && index === times.length - 1)) frames.push({ offset: Math.min(time + base, total) / total, opacity: 0 })
  })
  frames.push({ offset: 1, opacity: kept ? 1 : 0 })
  return frames
}

/** Hidden until the run's last moment, then shown over `quick`, and held. */
const showAtEnd = (total: number): Keyframe[] => [
  { offset: 0, opacity: 0 },
  { offset: Math.max(total - quick, 0) / total, opacity: 0, easing: EASE },
  { offset: 1, opacity: 1 },
]

/**
 * A diagram of the kit, run by its buttons. In full, a press sends the packet
 * through the run's stops and lights each as it lands; a run that is refused
 * or lost ends on a cross, and what stays lit says how it ended. In the gentle
 * form nothing travels: each press lights the run's next stop, over `quick`.
 * Either way the live region says what the run showed once it's over.
 *
 * `start` marks the diagram ready, which tells `Diagram` to leave presses to
 * this, and plays a press made before it arrived the first time it plays,
 * without saying it again. `stop` cancels every animation and takes both marks
 * off, so the drawing is the server's again: `Enhance` starts a module afresh
 * on a change of mode, and twice under StrictMode.
 */
export function start(root: HTMLElement, { mode }: { mode: MotionMode }): MotionHandle {
  const diagram = root.querySelector<HTMLElement>('[data-diagram]')
  const found = diagramFor(diagram?.dataset.diagram)
  if (!diagram || !found || typeof root.animate !== 'function') return STILL
  const { spec } = found
  const live = diagram.querySelector('[data-live]')

  let current: Animation[] = []
  const animate = (element: Element | null, keyframes: Keyframe[], options: KeyframeAnimationOptions) => {
    if (!element) return undefined
    const animation = element.animate(keyframes, { fill: 'forwards', ...options })
    current.push(animation)
    return animation
  }
  const clear = () => {
    current.forEach((animation) => animation.cancel())
    current = []
  }
  const say = (text: string) => {
    if (live) live.textContent = text
  }
  const outcome = (scenario: ScenarioSpec) =>
    diagram.querySelector<HTMLElement>(`[data-scenario="${scenario.id}"]`)?.dataset.outcome ?? ''

  const run = (scenario: ScenarioSpec, quiet: boolean) => {
    clear()
    const svg = shown(diagram)
    if (!svg) return
    const glow = (id: string) => svg.querySelector(`[data-part="${id}"] [data-glow]`)
    const { frames, visits, total } = schedule(spec, svg.dataset.layout as LayoutName, scenario)
    const packet = animate(svg.querySelector('[data-packet]'), frames, { duration: total })
    for (const id of new Set(visits.map((visit) => visit.part))) {
      const times = visits.filter((visit) => visit.part === id).map((visit) => visit.at)
      animate(glow(id), glowFrames(times, total, scenario.keep.includes(id)), { duration: total })
    }
    for (const id of scenario.keep.filter((kept) => !visits.some((visit) => visit.part === kept))) {
      animate(glow(id), showAtEnd(total), { duration: total })
    }
    if (scenario.down) {
      animate(svg.querySelector(`[data-cut="${scenario.down}"]`), [{ opacity: 0 }, { opacity: CUT }], { duration: quick, easing: EASE })
    }
    if (scenario.down || scenario.refused) {
      animate(svg.querySelector(`[data-mark="${scenario.id}"]`), showAtEnd(total), { duration: total })
    }
    if (!quiet) packet?.addEventListener('finish', () => say(outcome(scenario)), { once: true })
  }

  /** In the gentle form, the run a press is stepping through and the stop it has reached. */
  let stepping: { scenario: ScenarioSpec; stop: number } | undefined
  const lit = new Map<Element, number>()
  const fade = (element: Element | null, to: number) => {
    if (!element || (lit.get(element) ?? 0) === to) return
    animate(element, [{ opacity: lit.get(element) ?? 0 }, { opacity: to }], { duration: quick, easing: EASE })
    lit.set(element, to)
  }

  const step = (scenario: ScenarioSpec, quiet: boolean) => {
    const svg = shown(diagram)
    if (!svg) return
    const restart = stepping?.scenario !== scenario || stepping.stop === scenario.stops.length - 1
    if (restart) {
      clear()
      lit.clear()
    }
    const reached = restart ? 0 : stepping!.stop + 1
    stepping = { scenario, stop: reached }
    const stop = scenario.stops[reached]!
    const ending = reached === scenario.stops.length - 1
    const glowing = ending ? scenario.keep : [stop]
    for (const id of [...spec.nodes, ...spec.zones.map((zone) => zone.id)]) {
      fade(svg.querySelector(`[data-part="${id}"] [data-glow]`), glowing.includes(id) ? 1 : 0)
    }
    if (scenario.down) fade(svg.querySelector(`[data-cut="${scenario.down}"]`), CUT)
    if (ending && (scenario.down || scenario.refused)) fade(svg.querySelector(`[data-mark="${scenario.id}"]`), 1)
    const name = svg.querySelector(`[data-part="${stop}"] text`)?.textContent ?? ''
    if (!quiet) say(ending ? `${name}. ${outcome(scenario)}` : name)
  }

  const press = mode === 'full' ? run : step
  const listening = new AbortController()
  diagram.addEventListener(
    'click',
    (event) => {
      const button = (event.target as Element).closest<HTMLElement>('[data-scenario]')
      const scenario = spec.scenarios.find((each) => each.id === button?.dataset.scenario)
      if (scenario) press(scenario, false)
    },
    { signal: listening.signal },
  )

  let pending = spec.scenarios.find((each) => each.id === diagram.dataset.pending)
  diagram.removeAttribute('data-pending')
  diagram.setAttribute('data-ready', '')

  return {
    play: () => {
      if (pending) {
        press(pending, true)
        pending = undefined
        return
      }
      current.forEach((animation) => animation.playState === 'paused' && animation.play())
    },
    pause: () => current.forEach((animation) => animation.playState === 'running' && animation.pause()),
    stop: () => {
      listening.abort()
      clear()
      lit.clear()
      stepping = undefined
      diagram.removeAttribute('data-ready')
      diagram.removeAttribute('data-pending')
      say('')
    },
  }
}
