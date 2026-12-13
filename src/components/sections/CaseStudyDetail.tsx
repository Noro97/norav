import { useRef } from 'react'
import { useReveal } from '@/hooks/useReveal'
import { useBlock } from '@/content/ContentProvider'
import { PageGrid } from '@/components/layout/PageGrid'
import { CLAIM, CLAIM_VALUE, CLAIMS, PROSE, SECTION_HEADING, SECTION_INTRO } from '@/components/layout/section'
import type { CaseStudyDetailContent } from '@norav/content-schema'

interface Props {
  /**
   * Which study's decisions to read. The five case studies each have a type of
   * their own — a type names exactly one block on this site — so the component
   * is told which one it is rather than working it out.
   */
  type: string
}

/**
 * The reasoning under a case study's demo: what was decided, why, and what came
 * of it.
 *
 * Every part is optional and none of it has a placeholder. A study nobody has
 * written about yet renders nothing at all — not a heading over three dashes —
 * which is what lets the five be filled one at a time without the unfinished
 * ones looking broken.
 */
export function CaseStudyDetail({ type }: Props) {
  const block = useBlock<CaseStudyDetailContent>(type)
  const sectionRef = useRef<HTMLElement>(null)

  useReveal(sectionRef, '.detail-item')

  if (!block) return null
  const { title, intro, decisions, metrics } = block.content

  // Nothing written is not an empty section with a heading over it — it is no
  // section. The demo above already stands on its own.
  if (!title && !intro && decisions.length === 0 && metrics.length === 0) return null

  // No eyebrow (`sectionLabel`): in comp B the heading says what the section is.
  return (
    <section ref={sectionRef} className="pb-section-y">
      <PageGrid>
        {title && <h2 className={SECTION_HEADING}>{title}</h2>}
        {intro && <p className={SECTION_INTRO}>{intro}</p>}

        {metrics.length > 0 && (
          <dl className={`detail-item mb-stack ${CLAIMS}`}>
            {metrics.map((metric, index) => (
              <div key={index} className={CLAIM}>
                <dt className="min-w-0 text-pretty">{metric.label}</dt>
                <dd className={CLAIM_VALUE}>{metric.value}</dd>
              </div>
            ))}
          </dl>
        )}

        {decisions.length > 0 && (
          // Not numbered: these are points about one demo, not steps in an order.
          <ul className="grid gap-x-8 gap-y-12 md:grid-cols-2 lg:grid-cols-3">
            {decisions.map((decision, index) => (
              <li key={index} className="detail-item">
                <h3 className="font-display text-heading-small text-balance text-tertiary-ink">{decision.title}</h3>
                <p className={`mt-3 ${PROSE}`}>{decision.body}</p>
              </li>
            ))}
          </ul>
        )}
      </PageGrid>
    </section>
  )
}

/**
 * One per study, so `BLOCK_COMPONENTS` can name them the way it names every
 * other section and the lazy import stays a plain named export.
 */
export const LogisticsDetail = () => (
  <CaseStudyDetail type="logistics_detail" />
)
export const MerchDetail = () => (
  <CaseStudyDetail type="merch_detail" />
)
export const EcommerceDetail = () => (
  <CaseStudyDetail type="ecommerce_detail" />
)
export const OmniGridDetail = () => (
  <CaseStudyDetail type="omnigrid_detail" />
)
