import { useRef } from 'react'
import { PageGrid } from '@/components/layout/PageGrid'
import { SectionHead } from '@/components/layout/SectionHead'
import { RAISED, sectionSpace } from '@/components/layout/section'
import { useBlock } from '@/content/ContentProvider'
import type { BlockComponentProps } from '@/content/blocks'
import { useReveal } from '@/hooks/useReveal'
import type { MetricsContent, MetricsSettings } from '@norav/content-schema'

/**
 * Numbers as large figures (S33): each value in the display face at its heaviest, as big as the
 * page's second heading size, over what it counts and, in mono, where it comes from. Final from
 * the first frame; the tiles arrive one after another as the reader reaches them.
 */
export function Metrics({ blockId, first }: BlockComponentProps) {
  const block = useBlock<MetricsContent, MetricsSettings>('metrics', blockId)
  const listRef = useRef<HTMLDListElement>(null)
  useReveal(listRef, '[data-metric]')
  if (!block) return null
  const { content } = block

  return (
    <section className={sectionSpace(first)}>
      <PageGrid>
        <SectionHead title={content.title} intro={content.intro} first={first} />
        <dl ref={listRef} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {content.items.map((item, index) => (
            <div key={index} data-metric className={`flex flex-col p-card-padding ${RAISED}`}>
              <dt className="order-2 mt-4 text-body-regular text-pretty text-tertiary-ink">{item.label}</dt>
              <dd className="order-1 font-display text-heading-xlarge font-black tabular-nums text-tertiary-ink">
                {item.value}
              </dd>
              {item.source && <dd className="order-3 mt-auto pt-6 font-mono text-caption text-tertiary-muted">{item.source}</dd>}
            </div>
          ))}
        </dl>
      </PageGrid>
    </section>
  )
}
