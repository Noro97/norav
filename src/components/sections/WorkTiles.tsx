import { Link } from 'react-router'
import { PageGrid } from '@/components/layout/PageGrid'
import { SECTION_INTRO } from '@/components/layout/section'
import { Arrow } from '@/components/ui/ArrowLink'
import { useContent } from '@/content/ContentProvider'
import { focusStyle } from '@/content/focus'
import { hrefFor } from '@/content/routing'
import type { WorkCard } from '@/content/work'
import { Schematic } from '@/diagrams/schematic/Schematic'
import { specFor } from '@/diagrams/specs'
import { useHoverClip, type HoverClip } from '@/hooks/useHoverClip'
import { Enhance } from '@/motion/Enhance'
import { mayMoveOnHover } from '@/motion/hoverMotion'
import { DemoClip } from './DemoClip'
import { BAND, ListLine, listHeading } from './WorkCards'
import { clipFor, type WorkClip } from './workClips'
import type { WorkIndexContent } from '@norav/content-schema'

/** The schematics' packet, a chunk of its own that comes once the list is near. */
const loadSchematicMotion = () => import('@/diagrams/schematic/motion')

/** A tile's band: the cards' hairline and corners, at 16:10 whatever it holds, so nothing moves when a file arrives. */
const TILE_BAND = `${BAND} relative aspect-[16/10] bg-tertiary-card`

interface WorkTilesProps {
  content: WorkIndexContent
  cards: WorkCard[]
  first?: boolean
}

/**
 * The work as smaller cards (S30): two across from 768 px, each its picture over its words, as
 * `/work` lists the demos under the case studies' large cards. A demo's band is its first frame,
 * and five seconds of the demo in use while it's pointed at or focused (S18's clip), so the
 * section's one moving idea shows the demo working. No eyebrow and no label on a tile: the
 * heading says what the list is. The whole tile is the link, and its title names it.
 */
export function WorkTiles({ content, cards, first }: WorkTilesProps) {
  const { locale } = useContent()
  const Heading = first ? 'h1' : 'h2'
  const TileHeading = first ? 'h2' : 'h3'
  const drawsSchematics = cards.some((card) => !clipFor(card.page) && !card.picture && specFor(card.diagram))
  const list = (
    <ul data-layout="tiles" className="grid gap-x-8 gap-y-12 md:grid-cols-2">
      {cards.map((card) => (
        <Tile key={card.page} card={card} href={hrefFor(card.page, locale)} cta={content.ctaLabel} TileHeading={TileHeading} />
      ))}
    </ul>
  )

  return (
    <section className={first ? 'pt-36 pb-section-y md:pt-44' : 'pb-section-y'}>
      <PageGrid>
        <Heading className={listHeading(first)}>{content.title}</Heading>
        {content.intro && <p className={SECTION_INTRO}>{content.intro}</p>}
        {drawsSchematics ? (
          // The packet runs for a mouse or keyboard focus, so a touch screen, a reader who
          // asked for less motion and one saving data never fetch it.
          <Enhance load={loadSchematicMotion} when={mayMoveOnHover}>
            {list}
          </Enhance>
        ) : (
          list
        )}
        <ListLine content={content} />
      </PageGrid>
    </section>
  )
}

interface TileProps {
  card: WorkCard
  href: string
  cta: string
  TileHeading: 'h2' | 'h3'
}

function Tile({ card, href, cta, TileHeading }: TileProps) {
  const clip = clipFor(card.page)
  const hover = useHoverClip(clip?.webm)

  return (
    <li className="work-card group grid content-start gap-3" {...hover.triggers}>
      <TileBand card={card} clip={clip} hover={hover} />
      <TileHeading className="mt-3 font-display text-heading-small text-tertiary-ink break-words">
        {/* The tile's one link: its box covers the tile, so the whole tile answers a click. */}
        <Link to={href} className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none">
          {card.title}
        </Link>
      </TileHeading>
      {card.description && <p className="text-body-regular text-pretty text-tertiary-muted break-words">{card.description}</p>}
      {card.stack.length > 0 && <p className="font-mono text-caption text-tertiary-muted">{card.stack.join(' · ')}</p>}
      <p aria-hidden="true" className="flex items-center gap-2 pt-1 type-button text-primary-500">
        {cta}
        <Arrow />
      </p>
      {/* The focus ring goes round the tile the link covers, not the title. */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -inset-2 rounded-xl opacity-0 outline outline-2 outline-primary-500 group-has-[:focus-visible]:opacity-100"
      />
    </li>
  )
}

/** What a tile shows: the demo playing on a hover, else the picture the list names, else the case study's schematic. */
function TileBand({ card, clip, hover }: { card: WorkCard; clip: WorkClip | undefined; hover: HoverClip }) {
  if (clip) {
    return (
      <div data-work-band="" className={TILE_BAND}>
        <DemoClip clip={clip} hover={hover} />
      </div>
    )
  }
  if (card.picture) {
    return (
      <div data-work-band="" className={TILE_BAND}>
        {/* The title names the link; the page describes the picture in full. */}
        <img
          src={card.picture.src}
          alt=""
          width={card.picture.width}
          height={card.picture.height}
          loading="lazy"
          decoding="async"
          style={focusStyle(card.picture.focus)}
          className="absolute inset-0 h-full w-full object-cover"
        />
      </div>
    )
  }
  if (!specFor(card.diagram)) return null
  return (
    <div data-work-band="" className={TILE_BAND}>
      <div className="absolute inset-0 p-4">
        <Schematic id={card.diagram} />
      </div>
    </div>
  )
}
