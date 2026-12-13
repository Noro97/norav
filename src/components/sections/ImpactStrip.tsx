import { PageGrid } from '@/components/layout/PageGrid'
import { SiteLink } from '@/components/navigation/SiteLink'
import { useBlock } from '@/content/ContentProvider'
import type { BlockComponentProps } from '@/content/blocks'
import type { ImpactStripContent, ImpactStripSettings } from '@norav/content-schema'

type Stat = ImpactStripContent['stats'][number]

/**
 * The rule from a claim's first line down to its last, in the gutter left of the text,
 * so it moves nothing. It draws on a hover with a fine pointer, and appears
 * without drawing for keyboard focus elsewhere and under reduced motion.
 * `:focus-visible` already ignores the focus a click or a tap gives a link.
 */
const LINE =
  'pointer-events-none absolute -left-3 top-0 bottom-0 w-px origin-top scale-y-0 bg-primary-400 ' +
  'group-focus-visible:scale-y-100 pointer-fine:group-hover:scale-y-100 ' +
  'motion-safe:pointer-fine:transition-transform motion-safe:pointer-fine:duration-base motion-safe:pointer-fine:ease-arrive'

/** The words a reader can see are a link before pointing at them: the source, or the label if there is none. */
const CUE =
  'underline decoration-tertiary-ink/25 underline-offset-4 transition-colors duration-quick ' +
  'group-hover:decoration-primary-400 group-focus-visible:decoration-primary-400'

/** One claim: the number, what it counts, and beside it where it comes from (comp A's sentence, S29). */
function Claim({ stat, linked }: { stat: Stat; linked: boolean }) {
  const cue = linked ? CUE : ''
  return (
    <>
      {linked && <span aria-hidden="true" data-proof-line className={LINE} />}
      <span className="font-black tabular-nums">
        {stat.prefix}
        {stat.value}
        {stat.suffix}
      </span>{' '}
      <span className={stat.source ? '' : cue}>{stat.label}</span>
      {stat.source && (
        <>
          {' '}
          <span className={`claim-source font-mono text-caption text-tertiary-muted ${cue}`}>{stat.source}</span>
        </>
      )}
    </>
  )
}

/**
 * The numbers as one sentence each, final from the first frame: the number, what it counts,
 * and beside it where it comes from (D5: comp A's claims, set in comp B's display face). A
 * screenshot, a shared link and a recruiter skimming the page all see this, and a number
 * without its source is a counter, not evidence. A number that names its proof is a link to
 * it, so any claim is one click from the page that makes it.
 */
export function ImpactStrip({ blockId }: BlockComponentProps) {
  const block = useBlock<ImpactStripContent, ImpactStripSettings>('impact_strip', blockId)
  if (!block) return null
  const { content } = block

  return (
    <section className="pb-section-y" aria-label={content.label || undefined}>
      <PageGrid>
        <ul className="grid gap-6 font-display text-heading-thesis text-pretty text-tertiary-ink">
          {content.stats.map((stat, index) => (
            <li key={index}>
              {stat.href ? (
                <SiteLink href={stat.href} className="group relative inline-block">
                  <Claim stat={stat} linked />
                </SiteLink>
              ) : (
                <Claim stat={stat} linked={false} />
              )}
            </li>
          ))}
        </ul>
      </PageGrid>
    </section>
  )
}
