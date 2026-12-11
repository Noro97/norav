import type { CSSProperties } from 'react'
import type { CareerAxis } from '@/content/career'

/** The inline custom properties `.career-axis` in `index.css` places things by. */
type Place = CSSProperties & Record<'--a' | '--b' | '--lane' | '--lanes', number | undefined>

const BAR = 'career-axis-bar rounded-full motion-safe:transition-[opacity,background-color] motion-safe:duration-quick'

function barTone(current: boolean, lit: boolean | undefined): string {
  if (lit) return 'bg-primary-400'
  return current ? 'bg-tertiary-ink/60' : 'bg-tertiary-ink/35'
}

/**
 * The career on one time axis: a bar per role, as long as the role, from the
 * first start to the publication. Roles that overlap sit in a lane of their
 * own, and the current one ends in the rust live mark. Below 768 px the axis
 * stands up, the present at the top like the list beside it.
 *
 * It is drawn for the eye: the ordered list under it gives every reader the
 * same roles with their periods, so the axis is hidden from screen readers.
 * Every place is written into the page as it renders, so the prerendered HTML
 * is the final picture. With a tool chosen, the roles that used it light up
 * and the rest fade back; nothing moves.
 */
export function TimeAxis({ axis, using }: { axis: CareerAxis; using: ReadonlySet<string> | undefined }) {
  return (
    <div aria-hidden="true" data-career-axis className="career-axis mt-10" style={{ '--lanes': axis.lanes } as Place}>
      <div className="career-axis-lanes border-tertiary-ink/15">
        {axis.bars.map((bar) => {
          const lit = using?.has(bar.key)
          return (
            <span
              key={bar.key}
              data-role={bar.key}
              data-current={bar.current || undefined}
              data-lit={lit || undefined}
              data-dim={(using && !lit) || undefined}
              className={`${BAR} ${barTone(bar.current, lit)} ${using && !lit ? 'opacity-30' : ''}`}
              style={{ '--a': bar.from, '--b': bar.to, '--lane': bar.lane } as Place}
            />
          )
        })}
      </div>
      {axis.ticks.map((tick) => (
        <span
          key={tick.year}
          className="career-axis-tick font-mono text-caption text-tertiary-ink/55 tabular-nums"
          style={{ '--a': tick.at } as Place}
        >
          {tick.year}
        </span>
      ))}
    </div>
  )
}
