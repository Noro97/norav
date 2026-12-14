import { PageGrid } from '@/components/layout/PageGrid'
import { sectionSpace } from '@/components/layout/section'
import { useBlock } from '@/content/ContentProvider'
import type { BlockComponentProps } from '@/content/blocks'
import type { ComposerContent, ComposerSettings } from '@norav/content-schema'
import { firstHeadingAt, Part, type PartContext } from './parts'
import { TONES } from './tone'

const GAPS = { tight: 'gap-6', normal: 'gap-10', loose: 'gap-16' } as const

/**
 * A section the owner builds in the CMS from parts (A2): headings, rich text, images, a gallery,
 * a quote, stats, buttons, cards and two columns of them. Its settings choose the width (a
 * reading column, the page's column, or out to the gutters past it), the alignment, the space
 * between parts and the ground: the page's, raised, or coral for an ask. Publish does not check
 * settings, so each falls back to its default here.
 */
export function Composer({ blockId, first }: BlockComponentProps) {
  const block = useBlock<ComposerContent, Partial<ComposerSettings>>('composer', blockId)
  if (!block) return null
  const { content, settings } = block
  const tone = TONES[settings.background ?? 'ground'] ?? TONES.ground
  const center = settings.align === 'center'
  const gap = GAPS[settings.spacing ?? 'normal'] ?? GAPS.normal
  const width = settings.width ?? 'content'

  const headingAt = firstHeadingAt(content.parts)
  const context: PartContext = { tone, center, h1: first ? headingAt : null, cardLevel: headingAt ? 'h3' : 'h2' }

  const stack = (
    <div
      className={`grid ${gap} ${center ? 'justify-items-center text-center' : 'justify-items-start'} ${
        width === 'narrow' ? `max-w-[40rem] ${center ? 'mx-auto' : ''}` : ''
      } ${tone.panel}`}
    >
      {content.parts.map((part, index) => (
        <Part key={index} part={part} at={`${index}`} context={context} gap={gap} />
      ))}
    </div>
  )

  return (
    <section className={sectionSpace(first)}>
      {width === 'full' ? <div className="px-gutter-x">{stack}</div> : <PageGrid>{stack}</PageGrid>}
    </section>
  )
}
