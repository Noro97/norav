import type { MotionHandle, MotionMode } from '@/motion/types'
import { glowFrames, schedule } from '../kit/schedule'
import { specFor } from '../specs'
import { mainRun, schematicPace } from './run'

const STILL: MotionHandle = { play() {}, pause() {}, stop() {} }

/**
 * The work index's schematics, each run once by its row. A mouse that comes
 * onto a row, or keyboard focus that reaches it, sends the packet through the
 * row's main run and lights each step as it lands; everything fades back, so
 * the row ends as the server drew it. A row already running lets its run
 * finish rather than starting over, and leaving doesn't cut it short: it's two
 * seconds, and it ends on its own.
 *
 * A tap is left alone, since a touch screen sends a hover with it, and the
 * gentle form moves nothing: the still schematic already says what it shows.
 */
export function start(root: HTMLElement, { mode }: { mode: MotionMode }): MotionHandle {
  if (mode !== 'full' || typeof root.animate !== 'function') return STILL
  const listening = new AbortController()
  let current: Animation[] = []
  const running = new Set<SVGSVGElement>()

  const run = (svg: SVGSVGElement) => {
    const spec = specFor(svg.dataset.schematic)
    const scenario = spec && mainRun(spec)
    const packet = svg.querySelector('[data-packet]')
    // A work card holds a drawing for each width, and the page hides one of them.
    if (!spec || !scenario || !packet || running.has(svg) || svg.checkVisibility?.() === false) return
    running.add(svg)
    const { frames, visits, total } = schedule(spec, 'wide', scenario, schematicPace(scenario))
    const travel = packet.animate(frames, { duration: total })
    const glows = [...new Set(visits.map((visit) => visit.part))].flatMap((id) => {
      const glow = svg.querySelector(`[data-part="${id}"] [data-glow]`)
      const times = visits.filter((visit) => visit.part === id).map((visit) => visit.at)
      return glow ? [glow.animate(glowFrames(times, total, false), { duration: total })] : []
    })
    const mine = [travel, ...glows]
    current = [...current, ...mine]
    travel.addEventListener(
      'finish',
      () => {
        running.delete(svg)
        current = current.filter((animation) => !mine.includes(animation))
      },
      { once: true },
    )
  }

  for (const svg of root.querySelectorAll<SVGSVGElement>('svg[data-schematic]')) {
    const row = svg.closest('li') ?? svg
    const options = { signal: listening.signal }
    row.addEventListener('pointerenter', (event) => (event as PointerEvent).pointerType !== 'touch' && run(svg), options)
    row.addEventListener('focusin', () => run(svg), options)
  }

  return {
    play: () => current.forEach((animation) => animation.playState === 'paused' && animation.play()),
    pause: () => current.forEach((animation) => animation.playState === 'running' && animation.pause()),
    stop: () => {
      listening.abort()
      current.forEach((animation) => animation.cancel())
      current = []
      running.clear()
    },
  }
}
