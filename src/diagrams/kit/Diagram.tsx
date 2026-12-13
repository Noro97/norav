import { useId, type MouseEvent } from 'react'
import { Enhance } from '@/motion/Enhance'
import type { MotionModule } from '@/motion/types'
import { Drawing, word } from './Drawing'
import { last, type LayoutName } from './layout'
import type { DiagramLabels, DiagramSpec } from './types'

/** Both layouts go into the HTML; the stylesheet shows one, so nothing waits on script to fit. */
const LAYOUTS: { name: LayoutName; className: string }[] = [
  { name: 'wide', className: 'hidden md:block' },
  { name: 'narrow', className: 'md:hidden' },
]

interface Steps {
  /** The system these steps run in, if any. */
  zone?: string
  nodes: string[]
}

/** The steps in order, each run of them under the system it runs in: what the list a screen reader reads holds. */
function steps(spec: DiagramSpec): Steps[] {
  const zoneOf = (id: string) => spec.zones.find((zone) => zone.nodes.includes(id))?.id
  return spec.nodes.reduce<Steps[]>((groups, id) => {
    const zone = zoneOf(id)
    const previous = last(groups)
    if (zone && previous?.zone === zone) return [...groups.slice(0, -1), { zone, nodes: [...previous.nodes, id] }]
    return [...groups, { zone, nodes: [id] }]
  }, [])
}

/**
 * Before the motion has arrived, a press can't be shown, so it is said: its
 * outcome goes to the live region at once. The press is kept on the diagram
 * too, and the motion plays it once it starts. After that the motion handles
 * presses itself and marks the diagram ready, so this leaves them alone.
 */
function remember(event: MouseEvent<HTMLButtonElement>) {
  const button = event.currentTarget
  const diagram = button.closest('[data-diagram]')
  const scenario = button.dataset.scenario
  if (!diagram || !scenario || diagram.hasAttribute('data-ready')) return
  diagram.setAttribute('data-pending', scenario)
  const live = diagram.querySelector('[data-live]')
  if (live) live.textContent = button.dataset.outcome ?? ''
}

interface DiagramProps {
  spec: DiagramSpec
  /** The words, in the page's language. */
  labels: DiagramLabels
  /** One line under the drawing, which names the figure. */
  caption?: string
  /** The diagram's motion, defined at module scope so it keeps one identity (see `Enhance`). */
  load: () => Promise<MotionModule>
  className?: string
}

/**
 * A system, drawn. The figure reads its steps, under the systems they run in,
 * from a list only a screen reader sees; the drawing is for the eye. Its
 * buttons run the system one way or another once the motion has arrived, and
 * say what the run showed.
 */
export function Diagram({ spec, labels, caption, load, className }: DiagramProps) {
  const captionId = useId()
  const named = caption ? captionId : undefined
  return (
    <figure className={className} aria-labelledby={named}>
      <Enhance load={load}>
        <div data-diagram={spec.id}>
          <ol className="sr-only">
            {steps(spec).map(({ zone, nodes }) => (
              <li key={nodes[0]}>
                {zone ? word(spec, labels.zones, zone) : word(spec, labels.nodes, nodes[0]!)}
                {zone && (
                  <ol>
                    {nodes.map((id) => (
                      <li key={id}>{word(spec, labels.nodes, id)}</li>
                    ))}
                  </ol>
                )}
              </li>
            ))}
          </ol>
          {LAYOUTS.map(({ name, className: shown }) => (
            <Drawing key={name} spec={spec} labels={labels} name={name} className={shown} />
          ))}
          <div className="mt-6 flex flex-wrap gap-2">
            {spec.scenarios.map((scenario) => (
              <button
                key={scenario.id}
                type="button"
                data-scenario={scenario.id}
                data-outcome={word(spec, labels.outcomes, scenario.id)}
                onClick={remember}
                className="inline-flex min-h-11 items-center rounded-full border border-tertiary-ink/[0.1] px-4 font-mono text-caption text-tertiary-ink/70 transition-colors hover:border-tertiary-ink/25 hover:text-tertiary-ink"
              >
                {word(spec, labels.scenarios, scenario.id)}
              </button>
            ))}
          </div>
          <p data-live="" aria-live="polite" className="sr-only" />
        </div>
      </Enhance>
      {caption && (
        <figcaption id={captionId} className="mt-3 text-caption text-tertiary-ink/60">
          {caption}
        </figcaption>
      )}
    </figure>
  )
}
