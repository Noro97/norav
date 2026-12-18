import { useRef } from 'react'
import { PageGrid } from '@/components/layout/PageGrid'
import { SectionHead } from '@/components/layout/SectionHead'
import { itemHeading, RAISED, sectionSpace } from '@/components/layout/section'
import { SiteLink } from '@/components/navigation/SiteLink'
import { useBlock } from '@/content/ContentProvider'
import { focusBeside, focusStyle } from '@/content/focus'
import type { BlockComponentProps } from '@/content/blocks'
import { useReveal } from '@/hooks/useReveal'
import type { BentoGridContent, BentoGridSettings } from '@norav/content-schema'

type Tile = BentoGridContent['tiles'][number]

/** How much of the grid each size takes: four columns from 1024 px, two from 640 px, one below. */
const SPAN: Record<Tile['size'], string> = {
  small: '',
  wide: 'sm:col-span-2',
  tall: 'sm:row-span-2',
  large: 'sm:col-span-2 sm:row-span-2',
}

const VALUE: Record<Tile['size'], string> = {
  small: 'text-heading-xlarge',
  wide: 'text-heading-xlarge',
  tall: 'text-heading-xlarge',
  large: 'text-heading-display',
}

function TileBody({ tile, heading: Heading }: { tile: Tile; heading: 'h2' | 'h3' }) {
  const title = tile.href ? (
    // The title is the tile's one link, stretched over the whole tile.
    <SiteLink href={tile.href} className="after:absolute after:inset-0 after:content-['']">
      {tile.title}
    </SiteLink>
  ) : (
    tile.title
  )
  return (
    <>
      {tile.image && (
        <>
          <img
            src={tile.image}
            alt=""
            loading="lazy"
            decoding="async"
            style={focusStyle(focusBeside(tile, 'image'))}
            className="absolute inset-0 -z-20 h-full w-full object-cover transition-transform duration-slow ease-arrive motion-safe:pointer-fine:group-hover:scale-[1.04]"
          />
          <span aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-t from-tertiary-bg via-tertiary-bg/60 to-tertiary-bg/10" />
        </>
      )}
      {tile.value && (
        <p className={`font-display font-black tabular-nums text-tertiary-ink ${VALUE[tile.size]}`}>{tile.value}</p>
      )}
      <div className="mt-auto pt-6">
        <Heading className="flex items-start gap-2.5 font-display text-heading-small text-pretty text-tertiary-ink">
          {tile.live && (
            <span aria-hidden="true" className="relative mt-[0.3em] flex h-2.5 w-2.5 shrink-0">
              <span className="absolute inset-0 rounded-full bg-secondary-500 motion-safe:animate-ping" />
              <span className="relative h-2.5 w-2.5 rounded-full bg-secondary-500" />
            </span>
          )}
          {title}
        </Heading>
        {tile.body && <p className="mt-2 max-w-[39.44em] text-body-small text-pretty text-tertiary-muted">{tile.body}</p>}
      </div>
    </>
  )
}

/**
 * A mosaic of tiles in four sizes (S33), packed densely so the editor's order needs no gaps. A
 * tile holds a value set huge, or a picture under a shade of the ground, then a title and a line.
 * A tile that opens a page lifts under the pointer; `live` gives its title the green dot, which
 * pulses unless motion is reduced. The tiles arrive one after another.
 */
export function BentoGrid({ blockId, first }: BlockComponentProps) {
  const block = useBlock<BentoGridContent, BentoGridSettings>('bento_grid', blockId)
  const listRef = useRef<HTMLUListElement>(null)
  useReveal(listRef, '[data-tile]')
  if (!block) return null
  const { content } = block
  const heading = itemHeading(first, content.title)

  return (
    <section className={sectionSpace(first)}>
      <PageGrid>
        <SectionHead title={content.title} intro={content.intro} first={first} />
        <ul ref={listRef} className="grid grid-flow-row-dense gap-4 sm:auto-rows-[minmax(13rem,auto)] sm:grid-cols-2 lg:grid-cols-4">
          {content.tiles.map((tile, index) => (
            <li
              key={index}
              data-tile
              className={`group relative isolate flex flex-col overflow-hidden p-card-padding ${RAISED} ${SPAN[tile.size] ?? ''} ${
                tile.image ? 'min-h-52' : ''
              } ${
                tile.href ? 'transition-[opacity,transform,translate] duration-base ease-arrive motion-safe:pointer-fine:hover:-translate-y-1' : ''
              }`}
            >
              <TileBody tile={tile} heading={heading} />
            </li>
          ))}
        </ul>
      </PageGrid>
    </section>
  )
}
