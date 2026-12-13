import { SiteLink } from '@/components/navigation/SiteLink'
import { useBlock } from '@/content/ContentProvider'
import type { BlockComponentProps } from '@/content/blocks'
import type { ImpactStripContent, ImpactStripSettings } from '@norav/content-schema'

type Stat = ImpactStripContent['stats'][number]

const ROW = 'border-b border-tertiary-ink/15 py-6 sm:pr-8 lg:border-b-0 lg:py-8'

/**
 * The rule from a number down to its source, in the gutter left of the text,
 * so it moves nothing. It draws on a hover with a fine pointer, and appears
 * without drawing for keyboard focus elsewhere and under reduced motion.
 * `:focus-visible` already ignores the focus a click or a tap gives a link.
 */
const LINE =
  'pointer-events-none absolute -left-3 -top-2 bottom-0 w-px origin-top scale-y-0 bg-primary-400 ' +
  'group-focus-visible:scale-y-100 pointer-fine:group-hover:scale-y-100 ' +
  'motion-safe:pointer-fine:transition-transform motion-safe:pointer-fine:duration-base motion-safe:pointer-fine:ease-arrive'

/** The line a reader can see is a link before pointing at it: the source, or the label if there is none. */
const CUE =
  'underline decoration-tertiary-ink/25 underline-offset-4 transition-colors duration-quick ' +
  'group-hover:decoration-primary-400 group-focus-visible:decoration-primary-400'

function StatBody({ stat, linked }: { stat: Stat; linked: boolean }) {
  const cue = linked ? CUE : ''
  return (
    <>
      <p className="font-display text-heading-large font-black text-tertiary-ink tabular-nums leading-none">
        {stat.prefix}
        {stat.value}
        {stat.suffix}
      </p>
      <div className="relative flex flex-col gap-2">
        {linked && <span aria-hidden="true" data-proof-line className={LINE} />}
        <p className={`text-body-small text-tertiary-ink/80 leading-snug max-w-[16.24em] ${stat.source ? '' : cue}`}>{stat.label}</p>
        {stat.source && <p className={`text-caption text-tertiary-ink/55 ${cue}`}>{stat.source}</p>}
      </div>
    </>
  )
}

/**
 * The numbers, final from the first frame, each with what it counts and where
 * it comes from. A screenshot, a shared link and a recruiter skimming the page
 * all see this, and a number without its source is a counter, not evidence.
 * A number that names its proof is a link to it, so any claim is one click
 * from the page that makes it.
 */
export function ImpactStrip({ blockId }: BlockComponentProps) {
  const block = useBlock<ImpactStripContent, ImpactStripSettings>('impact_strip', blockId)
  if (!block) return null
  const { content } = block

  return (
    <section className="relative px-gutter-x pb-20 md:pb-28" aria-label={content.label || undefined}>
      <div className="w-full max-w-content mx-auto">
        <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border-t border-tertiary-ink/15">
          {content.stats.map((stat, index) =>
            stat.href ? (
              <li key={index} className={ROW}>
                <SiteLink href={stat.href} className="group relative flex flex-col gap-2">
                  <StatBody stat={stat} linked />
                </SiteLink>
              </li>
            ) : (
              <li key={index} className={`flex flex-col gap-2 ${ROW}`}>
                <StatBody stat={stat} linked={false} />
              </li>
            ),
          )}
        </ul>
      </div>
    </section>
  )
}
