import type { ReactNode } from 'react'
import { PageGrid } from '@/components/layout/PageGrid'
import { SectionHead } from '@/components/layout/SectionHead'
import { sectionSpace } from '@/components/layout/section'
import { SiteLink } from '@/components/navigation/SiteLink'
import { useBlock } from '@/content/ContentProvider'
import { focusBeside, focusStyle } from '@/content/focus'
import type { BlockComponentProps } from '@/content/blocks'
import type { GalleryContent, GallerySettings } from '@norav/content-schema'

type Picture = GalleryContent['images'][number]

const FRAME =
  'group relative isolate block overflow-hidden rounded-lg bg-tertiary-raised shadow-[0_28px_70px_-28px_rgb(0_0_0/0.75)]'
const IMAGE =
  'absolute inset-0 h-full w-full object-cover object-top transition-transform duration-slow ease-arrive motion-safe:pointer-fine:group-hover:scale-[1.04]'

/** A picture in the frame its cell reserves, with its caption over its foot. */
function Shot({ picture, className }: { picture: Picture; className: string }) {
  const body: ReactNode = (
    <>
      <img
        src={picture.image}
        alt={picture.alt}
        loading="lazy"
        decoding="async"
        style={focusStyle(focusBeside(picture, 'image'))}
        className={IMAGE}
      />
      {picture.caption && (
        <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-tertiary-bg/95 via-tertiary-bg/70 to-transparent px-5 pt-14 pb-4 text-body-small font-medium text-pretty text-tertiary-ink">
          {picture.caption}
        </span>
      )}
    </>
  )
  return (
    <li className={className}>
      {picture.href ? (
        <SiteLink href={picture.href} className={`${FRAME} h-full`}>
          {body}
        </SiteLink>
      ) : (
        <figure className={`${FRAME} h-full`}>{body}</figure>
      )}
    </li>
  )
}

/**
 * Real captures (S33). Every frame is a size the page holds from the first paint and the
 * picture fills it, so nothing moves when a file lands. `mosaic`: the first picture large, two
 * columns by two rows from 1024 px, the others beside and under it. `strip`: one row that
 * scrolls sideways and snaps to each picture. A picture eases larger under the pointer.
 */
export function Gallery({ blockId, first }: BlockComponentProps) {
  const block = useBlock<GalleryContent, GallerySettings>('gallery', blockId)
  if (!block) return null
  const { content, settings } = block
  const strip = settings.layout === 'strip'
  // The first picture fills a two-by-two square only when four others fill the square beside it.
  // With fewer, it spans the row when the count is odd, so the rest pair up.
  const lead = content.images.length >= 5
  const leadClass = lead
    ? 'col-span-2 aspect-[16/10] lg:row-span-2 lg:aspect-auto'
    : content.images.length % 2 === 1
      ? 'col-span-2 aspect-[16/10]'
      : 'aspect-[16/10]'

  return (
    <section className={sectionSpace(first)}>
      <PageGrid>
        <SectionHead title={content.title} intro={content.intro} first={first} />
      </PageGrid>
      {strip ? (
        <div className="page-grid">
          <ul
            tabIndex={0}
            aria-label={content.title || content.images[0]?.alt}
            className="scrollbar-hidden -mx-gutter-x flex snap-x snap-mandatory scroll-px-gutter-x gap-4 overflow-x-auto px-gutter-x pb-8"
          >
            {content.images.map((picture, index) => (
              <Shot key={index} picture={picture} className="aspect-[16/10] w-[82vw] max-w-[40rem] shrink-0 snap-start" />
            ))}
          </ul>
        </div>
      ) : (
        <PageGrid>
          <ul className={`grid grid-cols-2 gap-4 ${lead ? 'lg:grid-cols-4' : ''}`}>
            {content.images.map((picture, index) => (
              <Shot key={index} picture={picture} className={index === 0 ? leadClass : 'aspect-[16/10]'} />
            ))}
          </ul>
        </PageGrid>
      )}
    </section>
  )
}
