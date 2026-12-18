import { useRef } from 'react'
import { Bot, Database, Gauge, Layers, Server, Shield, Users, Workflow, type LucideIcon } from 'lucide-react'
import { PageGrid } from '@/components/layout/PageGrid'
import { SectionHead } from '@/components/layout/SectionHead'
import { itemHeading, RAISED, sectionSpace } from '@/components/layout/section'
import { useBlock } from '@/content/ContentProvider'
import type { BlockComponentProps } from '@/content/blocks'
import { useReveal } from '@/hooks/useReveal'
import type { CapabilitiesContent, CapabilitiesSettings } from '@norav/content-schema'

const ICONS: Record<string, LucideIcon> = {
  layers: Layers,
  server: Server,
  database: Database,
  gauge: Gauge,
  users: Users,
  workflow: Workflow,
  shield: Shield,
  bot: Bot,
}

const number = (index: number) => String(index + 1).padStart(2, '0')

/**
 * What I do, as large cards (S33): two across from 768 px, each with its number set huge and
 * faint in the corner, an icon, the kind of work in the display face, a line, and where it was
 * done in mono. A card lifts a little under the pointer; the cards arrive one after another.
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
            const Icon = ICONS[card.icon]
            return (
              <li
                key={index}
                data-card
                className={`group relative isolate flex min-h-[20rem] flex-col overflow-hidden p-card-padding transition-[opacity,transform,translate] duration-base ease-arrive motion-safe:pointer-fine:hover:-translate-y-1 ${RAISED}`}
              >
                <span
                  aria-hidden="true"
                  className="absolute -top-[0.12em] right-[0.08em] -z-10 font-display text-[clamp(7rem,14vw,12rem)] leading-none font-black text-tertiary-ink/[0.05]"
                >
                  {number(index)}
                </span>
                {Icon && (
                  <span className="mb-10 inline-flex h-14 w-14 items-center justify-center rounded-lg border border-tertiary-ink/25 text-tertiary-ink transition-colors duration-quick group-hover:border-tertiary-ink">
                    <Icon aria-hidden="true" size={26} strokeWidth={1.6} />
                  </span>
                )}
                <CardHeading className="font-display text-heading-medium text-pretty text-tertiary-ink">{card.title}</CardHeading>
                <p className="mt-4 max-w-[39.44em] text-body-regular text-pretty text-tertiary-muted">{card.body}</p>
                {card.proof && <p className="mt-auto pt-8 font-mono text-caption text-tertiary-muted">{card.proof}</p>}
              </li>
            )
          })}
        </ul>
      </PageGrid>
    </section>
  )
}
