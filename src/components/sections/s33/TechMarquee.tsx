import { sectionSpace } from '@/components/layout/section'
import { useBlock } from '@/content/ContentProvider'
import type { BlockComponentProps } from '@/content/blocks'
import type { TechMarqueeContent, TechMarqueeSettings } from '@norav/content-schema'

type Item = TechMarqueeContent['items'][number]

/** One run of the names. The second copy makes the loop seamless and is hidden from a screen reader. */
function Run({ items, copy }: { items: Item[]; copy?: boolean }) {
  return (
    <ul aria-hidden={copy || undefined} className={`marquee-run flex shrink-0 items-center ${copy ? 'marquee-copy' : ''}`}>
      {items.map((item, index) => (
        <li key={`${index} ${item.name}`} className="flex items-center">
          <span className="px-[0.35em]">{item.name}</span>
          <span aria-hidden="true" className="h-[0.16em] w-[0.16em] rounded-full bg-tertiary-ink/30" />
        </li>
      ))}
    </ul>
  )
}

/**
 * The tools as a ribbon in the display face (S33), set as large as the hero's second heading,
 * moving slowly and in two rows once there are enough names, the second the other way. Pointing
 * at it, or focusing it, holds it still. Under reduced motion it stands still and wraps, every name once.
 */
export function TechMarquee({ blockId, first }: BlockComponentProps) {
  const block = useBlock<TechMarqueeContent, TechMarqueeSettings>('tech_marquee', blockId)
  if (!block) return null
  const { items, label } = block.content
  const half = Math.ceil(items.length / 2)
  const rows = items.length >= 8 ? [items.slice(0, half), items.slice(half)] : [items]

  return (
    // Focus holds the ribbon still, as pointing does: the stop a keyboard or a tap can reach.
    <section aria-label={label} tabIndex={0} className={`marquee-band outline-offset-4 ${sectionSpace(first)}`}>
      <div className="grid gap-2 font-display text-heading-xlarge text-tertiary-ink">
        {rows.map((row, index) => (
          <div key={index} className={`marquee ${index % 2 ? 'marquee--reverse text-tertiary-muted' : ''}`}>
            <div className="marquee-track">
              <Run items={row} />
              <Run items={row} copy />
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
