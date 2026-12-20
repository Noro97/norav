import { useRef } from 'react'
import { PageGrid } from '@/components/layout/PageGrid'
import { SectionHead } from '@/components/layout/SectionHead'
import { itemHeading, RAISED, sectionSpace } from '@/components/layout/section'
import { useBlock } from '@/content/ContentProvider'
import type { BlockComponentProps } from '@/content/blocks'
import { useReveal } from '@/hooks/useReveal'
import type { CapabilitiesContent, CapabilitiesSettings } from '@norav/content-schema'

/** The drawn icons, by the name the CMS gives a card. A name with no drawing leaves the card to its words. */
const DRAWINGS: Record<string, string> = {
  layers: '/assets/capabilities/layers-v1.webp',
  database: '/assets/capabilities/database-v1.webp',
  gauge: '/assets/capabilities/gauge-v1.webp',
  users: '/assets/capabilities/users-v1.webp',
}

/**
 * What I do, as cards two across from 768 px: the kind of work in the display face, a line, where
 * it was done in mono, and a drawn icon in the corner, where a huge number stood until the owner
 * asked for smaller cards (2026-12-20). The icon sits beside the title, and beside all the words
 * from 1024 px, so it adds no height there. A long Russian title may hyphenate on the narrowest
 * phones, where it has no room beside the icon. A card lifts a little under the pointer; the
 * cards arrive one after another.
 */
export function Capabilities({ blockId, first }: BlockComponentProps) {
  const block = useBlock<CapabilitiesContent, CapabilitiesSettings>('capabilities', blockId)
  const listRef = useRef<HTMLUListElement>(null)
  useReveal(listRef, '[data-card]')
  if (!block) return null
  const { content } = block
  const CardHeading = itemHeading(first, content.title)

  return (
    <section className={sectionSpace(first)}>
      <PageGrid>
        <SectionHead title={content.title} intro={content.intro} first={first} />
        <ul ref={listRef} className="grid gap-4 md:grid-cols-2">
          {content.cards.map((card, index) => {
            const drawing = DRAWINGS[card.icon]
            // With no drawing to hold the second column, the words would flow into it.
            const beside = drawing ? 'lg:col-span-1' : ''
            return (
              <li
                key={index}
                data-card
                className={`grid grid-cols-[minmax(0,1fr)_auto] grid-rows-[auto_auto_1fr] gap-4 p-card-padding transition-[opacity,transform,translate] duration-base ease-arrive motion-safe:pointer-fine:hover:-translate-y-1 ${RAISED}`}
              >
                <CardHeading className={`${drawing ? '' : 'col-span-2'} self-center font-display hyphens-auto text-heading-medium text-pretty text-tertiary-ink`}>{card.title}</CardHeading>
                {drawing && (
                  <img
                    src={drawing}
                    alt=""
                    width={256}
                    height={256}
                    loading="lazy"
                    decoding="async"
                    className="col-start-2 row-start-1 h-16 w-16 lg:row-span-3 lg:h-32 lg:w-32"
                  />
                )}
                <p className={`col-span-2 text-body-regular text-pretty text-tertiary-muted ${beside}`}>{card.body}</p>
                {card.proof && (
                  <p className={`col-span-2 self-end font-mono text-caption text-tertiary-muted ${beside}`}>{card.proof}</p>
                )}
              </li>
            )
          })}
        </ul>
      </PageGrid>
    </section>
  )
}
