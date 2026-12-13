import { useRef } from 'react'
import { PageGrid } from '@/components/layout/PageGrid'
import { SectionHead } from '@/components/layout/SectionHead'
import { RAISED, sectionSpace } from '@/components/layout/section'
import { useBlock } from '@/content/ContentProvider'
import type { BlockComponentProps } from '@/content/blocks'
import { useReveal } from '@/hooks/useReveal'
import type { ToolStackContent, ToolStackSettings } from '@norav/content-schema'

/**
 * Tools as tiles (S33): a mark in the display face on a square of the ink, the tool's name and
 * what it did. Two across on a phone, four from 1024 px; the mark tilts under the pointer.
 */
export function ToolStack({ blockId, first }: BlockComponentProps) {
  const block = useBlock<ToolStackContent, ToolStackSettings>('tool_stack', blockId)
  const listRef = useRef<HTMLUListElement>(null)
  useReveal(listRef, '[data-tool]')
  if (!block) return null
  const { content } = block

  return (
    <section className={sectionSpace(first)}>
      <PageGrid>
        <SectionHead title={content.title} intro={content.intro} first={first} />
        <ul ref={listRef} className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {content.tools.map((tool, index) => (
            <li key={index} data-tool className={`group flex flex-col p-card-padding ${RAISED}`}>
              <span
                aria-hidden="true"
                className="flex h-16 w-16 items-center justify-center rounded-lg bg-tertiary-ink font-display text-heading-small text-tertiary-bg transition-transform duration-base ease-arrive motion-safe:pointer-fine:group-hover:-rotate-6"
              >
                {tool.mark}
              </span>
              <p className="mt-8 font-display text-heading-small text-tertiary-ink">{tool.name}</p>
              {tool.note && <p className="mt-2 text-body-small text-pretty text-tertiary-muted">{tool.note}</p>}
            </li>
          ))}
        </ul>
      </PageGrid>
    </section>
  )
}
