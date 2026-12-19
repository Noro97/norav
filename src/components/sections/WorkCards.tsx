import { useEffect, useRef, type CSSProperties } from 'react'
import { Link } from 'react-router'
import { PageGrid } from '@/components/layout/PageGrid'
import { FORMAT_LINE, PAGE_TITLE, SECTION_HEADING, SECTION_INTRO } from '@/components/layout/section'
import { Arrow, ArrowLink } from '@/components/ui/ArrowLink'
import { BUTTON_PRIMARY } from '@/components/ui/button'
import { useContent } from '@/content/ContentProvider'
import { cardFrame, cardSrcSet } from '@/content/figure-frame'
import { focusStyle } from '@/content/focus'
import { hrefFor } from '@/content/routing'
import type { WorkCard, WorkPicture } from '@/content/work'
import { Drawing } from '@/diagrams/kit/Drawing'
import { diagramFor } from '@/diagrams/registry'
import { Enhance } from '@/motion/Enhance'
import { mayMoveOnHover } from '@/motion/hoverMotion'
import { tendStack } from '@/motion/work-stack/tend'
import { demoStill } from './demoStills'
import styles from './work-stack.css?inline'
import type { Locale, WorkIndexContent, WorkIndexSettings } from '@norav/content-schema'

/** The packet that runs through a card's diagram, a chunk of its own that comes once the list is near. */
const loadSchematicMotion = () => import('@/diagrams/schematic/motion')

/** A tile's picture or drawing: a hairline round it and comp B's 10 px corners. */
export const BAND = 'work-card-band overflow-hidden rounded-lg ring-1 ring-tertiary-ink/[0.08]'

/** What a card's picture is drawn at, for `srcset`: seven of the card's twelve parts from 1024 px, which stop growing at 1440 px. */
const CARD_SIZES = '(min-width: 1440px) 740px, (min-width: 1024px) 52vw, 90vw'

type PictureSide = NonNullable<WorkIndexSettings['pictureSide']>

/** The side the nth card's picture takes beside its words: the right, unless the CMS says otherwise. `alternate` starts there too. */
export function sideOf(setting: PictureSide | undefined, index: number): 'left' | 'right' {
  if (setting === 'alternate') return index % 2 === 0 ? 'right' : 'left'
  return setting === 'left' ? 'left' : 'right'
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

/** What a card shows large: its picture; else, for a demo, its still. */
function pictureFor(card: WorkCard): WorkPicture | undefined {
  return card.picture ?? demoStill(card.page)
}

/** The depth of the stack, a chunk of its own that comes once the list is near. */
const loadStackMotion = () => import('@/motion/work-stack/motion')

/**
 * The work as a stack (owner, 2026-12-19): "Stacking Cards" in the site's own colours and type. Each
 * card docks under the header and the next comes up over it, its row with the number and the title
 * staying in view; a click on the row of a covered card brings it back. The styles are
 * `work-stack.css`, the depth `@/motion/work-stack`. From 1024 px the picture stands beside the words
 * on the side the CMS chose, the right unless it says otherwise; under the row on a narrower screen. A case
 * study with no screenshot has its diagram there. The whole card is the link, and its title names it.
 */
export function WorkCards({ content, cards, first, pictureSide }: WorkCardsProps) {
  const { locale } = useContent()
  const stack = useRef<HTMLUListElement>(null)
  const Heading = first ? 'h1' : 'h2'
  const CardHeading = first ? 'h2' : 'h3'
  const drawsDiagrams = cards.some((card) => !pictureFor(card) && diagramFor(card.diagram))

  // Other pages are another stack: its script measures the cards it started with.
  const pages = cards.map((card) => card.page).join()

  useEffect(() => (stack.current ? tendStack(stack.current) : undefined), [pages])

  const list = (
    <ul ref={stack} data-layout="cards" className="work-stack mt-stack" style={{ '--last': cards.length - 1 } as CSSProperties}>
      {cards.map((card, index) => (
        <li key={card.page} data-picture-side={sideOf(pictureSide, index)} className="work-slot" style={{ '--i': index } as CSSProperties}>
          <div className="work-sheet group">
            <div className="work-row">
              <span aria-hidden="true" className="font-mono text-body-small text-tertiary-muted tabular-nums">
                {String(index + 1).padStart(2, '0')}
              </span>
              <CardHeading className="min-w-0 font-display text-heading-small text-tertiary-ink break-words">
                {/* The card's one link: its box covers the card, so the whole card answers a click. */}
                <Link
                  to={hrefFor(card.page, locale)}
                  className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none"
                >
                  {card.title}
                </Link>
              </CardHeading>
            </div>
            <div className="work-body">
              <CardBand card={card} picture={pictureFor(card)} locale={locale} lead={first === true && index === 0} />
              <div className="work-words">
                {card.format && <p className={FORMAT_LINE}>{card.format}</p>}
                {card.description && <p className="max-w-[39.44em] text-body-regular text-pretty text-tertiary-muted break-words lg:text-body-large">{card.description}</p>}
                {card.stack.length > 0 && <p className="work-tech font-mono text-body-small text-tertiary-muted">{card.stack.join(' · ')}</p>}
                <p aria-hidden="true" className={`${BUTTON_PRIMARY} gap-2 group-hover:bg-primary-400`}>
                  {content.ctaLabel}
                  <Arrow />
                </p>
              </div>
            </div>
            <span aria-hidden="true" className="work-shade" />
          </div>
        </li>
      ))}
    </ul>
  )

  return (
    <section className={first ? 'pt-36 pb-section-y md:pt-44' : 'py-section-y'}>
      {/* With the stack rather than in the page's stylesheet, which every page loads. */}
      <style>{styles}</style>
      <PageGrid>
        <Heading className={listHeading(first)}>{content.title}</Heading>
        {content.intro && <p className={SECTION_INTRO}>{content.intro}</p>}
        <Enhance key={pages} load={loadStackMotion}>
          {drawsDiagrams ? (
            // The packet runs for a mouse or keyboard focus, so a touch screen, a reader who
            // asked for less motion and one saving data never fetch it.
            <Enhance load={loadSchematicMotion} when={mayMoveOnHover}>
              {list}
            </Enhance>
          ) : (
            list
          )}
        </Enhance>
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
 * The card's picture. The stylesheet holds its box from the first paint, so nothing moves when the
 * file arrives; a screenshot fills it from its top, or from its focal point, and one that isn't wide sits whole in it. It loads
 * lazily, unless it leads the page. A diagram is drawn in the HTML.
 */
function CardBand({ card, picture, locale, lead }: CardBandProps) {
  if (picture) {
    const frame = cardFrame(picture)
    const srcSet = cardSrcSet(picture.src)
    return (
      <div data-work-band="" className="work-shot">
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
          className={frame.fit === 'cover' ? 'object-cover' : 'object-contain'}
        />
      </div>
    )
  }
  const diagram = diagramFor(card.diagram)
  if (!diagram) return null
  return (
    // On the page's own ground, as on the case study.
    <div data-work-band="" className="work-plate">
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
