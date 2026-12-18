import { useRef, type CSSProperties } from 'react'
import { PageGrid } from '@/components/layout/PageGrid'
import { SectionHead } from '@/components/layout/SectionHead'
import { itemHeading, sectionSpace } from '@/components/layout/section'
import { useBlock } from '@/content/ContentProvider'
import type { BlockComponentProps } from '@/content/blocks'
import { useReveal } from '@/hooks/useReveal'
import type { ProcessContent, ProcessSettings } from '@norav/content-schema'

const MAX_ACROSS = 5

/**
 * Steps on one track (S33): a numbered node per step on a rule, across the page from 1024 px
 * and down its left edge on a phone, each step's title in the display face and its line under
 * it. The steps arrive along the track, one after another, so the order reads as motion.
 */
export function Process({ blockId, first }: BlockComponentProps) {
  const block = useBlock<ProcessContent, ProcessSettings>('process', blockId)
  const listRef = useRef<HTMLOListElement>(null)
  useReveal(listRef, '[data-step]')
  if (!block) return null
  const { content } = block
  const StepHeading = itemHeading(first, content.title)
  // Up to five steps run across from 1024 px; more would leave each too narrow for its title.
  const row = content.steps.length <= MAX_ACROSS

  return (
    <section className={sectionSpace(first)}>
      <PageGrid>
        <SectionHead title={content.title} intro={content.intro} first={first} />
        <ol
          ref={listRef}
          className={`process grid gap-10 ${row ? 'process--row lg:gap-6' : ''}`}
          style={{ '--steps': content.steps.length } as CSSProperties}
        >
          {content.steps.map((step, index) => (
            <li key={index} data-step className={`relative pl-20 ${row ? 'lg:pl-0 lg:pt-24' : ''}`}>
              <span
                aria-hidden="true"
                className="absolute top-0 left-0 flex h-14 w-14 items-center justify-center rounded-full border border-tertiary-ink/30 bg-tertiary-bg font-display text-heading-small text-tertiary-ink"
              >
                {index + 1}
              </span>
              <StepHeading className="font-display text-heading-small text-pretty text-tertiary-ink">{step.title}</StepHeading>
              {step.body && <p className="mt-3 max-w-[39.44em] text-body-regular text-pretty text-tertiary-muted">{step.body}</p>}
            </li>
          ))}
        </ol>
      </PageGrid>
    </section>
  )
}
