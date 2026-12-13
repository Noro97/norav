import { PageGrid } from '@/components/layout/PageGrid'
import { SECTION_HEADING } from '@/components/layout/section'
import { useBlock } from '@/content/ContentProvider'
import type { BlockComponentProps } from '@/content/blocks'
import type { KitFaqContent } from '@norav/content-schema'

/**
 * The questions a hiring manager asks first, all of them open.
 *
 * The imported kit drew these as an accordion that showed one answer at a time.
 * Six short answers read faster than six clicks, and a page that hides its
 * answers hides them from search and from Ctrl+F too. The block and its fields
 * are the kit's, so the CMS form is unchanged; only the drawing is the site's:
 * comp B's question in the display face over its answer, two across from
 * 1024 px, and no eyebrow (S30).
 */
export function Faq({ blockId }: BlockComponentProps) {
  const block = useBlock<KitFaqContent>('kit_faq', blockId)
  if (!block) return null
  const { content } = block
  const title = [content.title, content.titleAccent, content.titleTail]
    .filter(Boolean)
    .join(' ')
    .replace(/ ([.,;:!?])/g, '$1')

  return (
    <section className="pb-section-y">
      <PageGrid>
        {title && <h2 className={SECTION_HEADING}>{title}</h2>}
        <dl className="grid gap-x-8 gap-y-12 lg:grid-cols-2">
          {content.items.map((item, index) => (
            <div key={index}>
              <dt className="font-display text-heading-small text-balance text-tertiary-ink">{item.q}</dt>
              <dd className="mt-3 max-w-[35.96em] text-body-regular text-pretty text-tertiary-muted">{item.a}</dd>
            </div>
          ))}
        </dl>
      </PageGrid>
    </section>
  )
}
