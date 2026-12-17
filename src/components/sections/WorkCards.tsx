import { Link } from 'react-router'
import { PageGrid } from '@/components/layout/PageGrid'
import { PAGE_TITLE, SECTION_HEADING, SECTION_INTRO } from '@/components/layout/section'
import { Arrow, ArrowLink } from '@/components/ui/ArrowLink'
import { useContent } from '@/content/ContentProvider'
import { cardFrame, cardSrcSet } from '@/content/figure-frame'
import { focusStyle } from '@/content/focus'
import { hrefFor } from '@/content/routing'
import type { WorkCard, WorkPicture } from '@/content/work'
import { Drawing } from '@/diagrams/kit/Drawing'
import { diagramFor } from '@/diagrams/registry'
import { Enhance } from '@/motion/Enhance'
import { mayMoveOnHover } from '@/motion/hoverMotion'
import { CLIP_POSTER } from './DemoClip'
import { clipFor } from './workClips'
import type { Locale, WorkIndexContent, WorkIndexSettings } from '@norav/content-schema'

/** The packet that runs through a card's diagram, a chunk of its own that comes once the list is near. */
const loadSchematicMotion = () => import('@/diagrams/schematic/motion')

/** A card's picture or drawing: a hairline round it and comp B's 10 px corners. */
export const BAND = 'work-card-band overflow-hidden rounded-lg ring-1 ring-tertiary-ink/[0.08]'

/** What a card's picture is drawn at, for `srcset`: nine of the column's twenty parts from 1024 px, which stop growing at 1440 px. */
const CARD_SIZES = '(min-width: 1440px) 576px, (min-width: 1024px) 41vw, 100vw'

type PictureSide = NonNullable<WorkIndexSettings['pictureSide']>

/** The side the nth card's picture takes beside its words; `alternate` starts on the left. */
export function sideOf(setting: PictureSide | undefined, index: number): 'left' | 'right' {
  if (setting === 'alternate') return index % 2 === 0 ? 'left' : 'right'
  return setting === 'right' ? 'right' : 'left'
}

/** A list's heading: a page title when the list opens the page, else a section heading. */
export function listHeading(first: boolean | undefined): string {
  return first ? PAGE_TITLE : SECTION_HEADING
}

interface WorkCardsProps {
  content: WorkIndexContent
  cards: WorkCard[]
  first?: boolean
  /** The CMS's choice of side for the pictures (`settings.pictureSide`). */
  pictureSide?: PictureSide
}

/** What a card shows large: its picture; else, for a demo, the first frame of its clip. */
function pictureFor(card: WorkCard): WorkPicture | undefined {
  if (card.picture) return card.picture
  const clip = clipFor(card.page)
  return clip ? { src: clip.poster, ...CLIP_POSTER } : undefined
}

/**
 * The work, each card no taller than a screen (owner, 2026-12-16): from 1024 px a screenshot at
 * its own ratio over nine parts of twenty and what it is beside it over eleven, on the side the
 * CMS chose (owner, 2026-12-17); under it on a narrower screen. A case study with no screenshot draws its diagram across the column, with its
 * words under it in the same two parts (D5; comp B's panel over a wide band was S28). The heading is the section's
 * only words above the cards: no eyebrow, and no label on each card, which the heading says.
 * The whole card is the link, and its title names it.
 */
export function WorkCards({ content, cards, first, pictureSide }: WorkCardsProps) {
  const { locale } = useContent()
  const Heading = first ? 'h1' : 'h2'
  const CardHeading = first ? 'h2' : 'h3'
  const drawsDiagrams = cards.some((card) => !pictureFor(card) && diagramFor(card.diagram))
  // `alternate` turns on the cards with a screenshot only: a diagram spans the column and has no side.
  const pictured = cards.filter((card) => pictureFor(card)).map((card) => card.page)
  const list = (
    <ul data-layout="cards" className="grid gap-section-y">
      {cards.map((card, index) => (
        <li key={card.page} data-picture-side={pictured.includes(card.page) ? sideOf(pictureSide, pictured.indexOf(card.page)) : undefined} className="work-card group">
          <CardBand card={card} picture={pictureFor(card)} locale={locale} lead={first === true && index === 0} />
          <div className="work-card-panel grid content-center gap-4">
            <CardHeading className="font-display text-heading-large text-tertiary-ink break-words">
              {/* The card's one link: its box covers the card, so the whole card answers a click. */}
              <Link
                to={hrefFor(card.page, locale)}
                className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none"
              >
                {card.title}
              </Link>
            </CardHeading>
            {card.description && <p className="max-w-[30em] text-body-large text-pretty text-tertiary-muted break-words">{card.description}</p>}
            {card.stack.length > 0 && <p className="font-mono text-body-small text-tertiary-muted">{card.stack.join(' · ')}</p>}
            <p aria-hidden="true" className="flex items-center gap-2 pt-2 type-button text-primary-500">
              {content.ctaLabel}
              <Arrow />
            </p>
          </div>
          {/* The focus ring goes round the card the link covers, not the title. */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -inset-2 rounded-xl opacity-0 outline outline-2 outline-primary-500 group-has-[:focus-visible]:opacity-100"
          />
        </li>
      ))}
    </ul>
  )

  return (
    <section className={first ? 'pt-36 pb-section-y md:pt-44' : 'py-section-y'}>
      <PageGrid>
        <Heading className={listHeading(first)}>{content.title}</Heading>
        {content.intro && <p className={SECTION_INTRO}>{content.intro}</p>}
        {drawsDiagrams ? (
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

/** The line after the last card, to the rest of the work elsewhere: the demos, on the home page (S29). */
export function ListLine({ content }: { content: WorkIndexContent }) {
  if (!content.linkLabel || !content.linkHref) return null
  return (
    <p className="mt-stack">
      <ArrowLink href={content.linkHref}>{content.linkLabel}</ArrowLink>
    </p>
  )
}

interface CardBandProps {
  card: WorkCard
  picture: WorkPicture | undefined
  locale: Locale
  /** The first card of a list that opens the page: its picture is likely the largest paint. */
  lead: boolean
}

/**
 * The card's picture, holding its frame from the first paint, so nothing below moves when the
 * file arrives. A screenshot loads lazily at its own ratio, unless it leads the page; a diagram
 * is drawn in the HTML.
 */
function CardBand({ card, picture, locale, lead }: CardBandProps) {
  if (picture) {
    const frame = cardFrame(picture)
    const srcSet = cardSrcSet(picture.src)
    return (
      <div data-work-band="" className={`${BAND} bg-tertiary-raised`} style={{ aspectRatio: frame.aspectRatio }}>
        {/* The title names the link; the case study describes the figure in full. */}
        <img
          src={picture.src}
          srcSet={srcSet}
          sizes={srcSet ? CARD_SIZES : undefined}
          alt=""
          width={frame.width}
          height={frame.height}
          loading={lead ? 'eager' : 'lazy'}
          fetchPriority={lead ? 'high' : undefined}
          decoding="async"
          style={frame.fit === 'cover' ? focusStyle(picture.focus) : undefined}
          className={`h-full w-full ${frame.fit === 'cover' ? 'object-cover' : 'object-contain'}`}
        />
      </div>
    )
  }
  const diagram = diagramFor(card.diagram)
  if (!diagram) return null
  return (
    // On the page's own ground, as on the case study.
    <div data-work-band="" className={`${BAND} work-card-plate`}>
      {/* From 768 px the wide drawing, a little over its own size at most; below that its words
          would be too small to read, so a phone gets the narrow one, near its own size. */}
      <div className="mx-auto hidden max-w-[44rem] md:block">
        <Drawing spec={diagram.spec} labels={diagram.labels[locale]} name="wide" className="w-full" schematic />
      </div>
      <div className="mx-auto max-w-[17rem] md:hidden">
        <Drawing spec={diagram.spec} labels={diagram.labels[locale]} name="narrow" className="w-full" />
      </div>
    </div>
  )
}
