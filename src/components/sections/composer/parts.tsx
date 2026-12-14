import { SiteLink } from '@/components/navigation/SiteLink'
import { RichText } from '@/components/ui/RichText'
import { escapeRichText } from '@norav/content-schema/rich-text'
import { isLinkTarget } from '@norav/content-schema/link-target'
import type { ComposerCard, ComposerInnerPart, ComposerPart } from '@norav/content-schema'
import { ComposerGallery } from './ComposerGallery'
import type { Tone } from './tone'

/** What every part is drawn with: the ground's colours, and where the headings sit. */
export interface PartContext {
  tone: Tone
  center: boolean
  /** Each heading's level, and each card grid's titles', by where the part is (`2`, `3.left.0`). */
  levels: ReadonlyMap<string, HeadingLevel>
}

type HeadingLevel = 1 | 2 | 3 | 4

/**
 * The section's outline, in reading order, the left column before the right. The first heading
 * is the page's H1 when the section opens the page. After that a large heading is an H2, and a
 * medium one an H3 once an H2 stands above it, so no level is skipped. A card's title sits one
 * under the heading before it, or is an H2 with none.
 */
export function headingLevels(parts: readonly ComposerPart[], opensPage: boolean): Map<string, HeadingLevel> {
  const levels = new Map<string, HeadingLevel>()
  let last: HeadingLevel | null = null
  let underTwo = false
  const visit = (part: ComposerInnerPart, at: string) => {
    if (part.kind === 'heading') {
      const level: HeadingLevel = last === null && opensPage ? 1 : part.size === 'medium' && underTwo ? 3 : 2
      if (level === 2) underTwo = true
      last = level
      levels.set(at, level)
    } else if (part.kind === 'cards') {
      levels.set(at, last === null ? 2 : (Math.min(last + 1, 4) as HeadingLevel))
    }
  }
  parts.forEach((part, index) => {
    if (part.kind !== 'columns') return visit(part, `${index}`)
    for (const side of ['left', 'right'] as const) part[side].forEach((inner, at) => visit(inner, `${index}.${side}.${at}`))
  })
  return levels
}

/**
 * An image part's frame, held from the first paint so nothing moves when the file lands. Set
 * inline: the page's stylesheet is inlined in every page's head, and a ratio only this part uses
 * would grow it for pages that never show one.
 */
const RATIOS = { wide: '16 / 9', landscape: '4 / 3', square: '1', portrait: '4 / 5' } as const

const HEADING_SIZES = {
  h1: 'text-heading-xlarge max-w-[11em]',
  large: 'text-heading-large max-w-[14em]',
  medium: 'text-heading-medium max-w-[26.68em]',
} as const

/** A stat row's columns by how many stats it holds, so no column stands empty. */
const STAT_COLUMNS: Record<number, string> = {
  2: 'sm:grid-cols-2',
  3: 'sm:grid-cols-2 lg:grid-cols-3',
  4: 'sm:grid-cols-2 lg:grid-cols-4',
}

/** Parts that fill the width they are given rather than their words' measure, centred or not. */
const STRETCH = 'w-full'

function Card({ card, level, context }: { card: ComposerCard; level: HeadingLevel; context: PartContext }) {
  const { tone } = context
  const from = typeof card.ref === 'object' ? card.ref : null
  const title = card.title.trim() || from?.title || ''
  // The card's own words win over the item's; the item's line is plain text, so it is escaped as rich text.
  const text = card.text || (from?.text ? escapeRichText(from.text) : '')
  const image = card.image || from?.image || ''
  // Publish checks where an item leads; checked again here, since a card draws what it is given.
  const href = card.link.href || (from && isLinkTarget(from.href) ? from.href : '')
  const Heading = `h${level}` as const
  return (
    <li className={`flex flex-col overflow-hidden text-left ${tone.surface}`}>
      {image && (
        <div className="relative aspect-[16/10] bg-tertiary-raised">
          <img src={image} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" />
        </div>
      )}
      <div className="flex flex-1 flex-col gap-3 p-card-padding">
        <Heading className={`font-display text-heading-small text-balance ${tone.ink}`}>
          {href && !card.link.label ? (
            <SiteLink href={href} className="underline-offset-4 hover:underline">
              {title}
            </SiteLink>
          ) : (
            title
          )}
        </Heading>
        <RichText value={text} className={`text-body-regular text-pretty ${tone.muted}`} />
        {href && card.link.label && (
          <SiteLink href={href} className={`mt-auto pt-2 type-button underline underline-offset-4 ${tone.ink}`}>
            {card.link.label}
          </SiteLink>
        )}
      </div>
    </li>
  )
}

/** One part of a Composer section, any kind but two columns. */
export function InnerPart({ part, at, context }: { part: ComposerInnerPart; at: string; context: PartContext }) {
  const { tone, center } = context
  switch (part.kind) {
    case 'heading': {
      const level = context.levels.get(at) ?? 2
      const Heading = `h${level}` as const
      const size = level === 1 ? HEADING_SIZES.h1 : HEADING_SIZES[part.size]
      return <Heading className={`font-display text-balance ${size} ${tone.ink}`}>{part.heading}</Heading>
    }
    case 'text':
      return (
        <RichText
          value={part.body}
          className={
            part.lead
              ? `max-w-[32em] text-body-large text-pretty ${tone.ink}`
              : `max-w-[35.96em] text-body-regular text-pretty ${tone.muted}`
          }
        />
      )
    case 'image':
      return (
        <figure className={STRETCH}>
          <div
            className="relative overflow-hidden rounded-lg bg-tertiary-raised"
            style={{ aspectRatio: RATIOS[part.ratio] ?? RATIOS.wide }}
          >
            <img src={part.image} alt={part.alt} loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" />
          </div>
          {part.caption && <figcaption className={`mt-3 text-body-small text-pretty ${tone.muted}`}>{part.caption}</figcaption>}
        </figure>
      )
    case 'gallery':
      return <ComposerGallery pictures={part.images} tone={tone} />
    case 'quote':
      return (
        <figure className="max-w-[34.8em]">
          <blockquote>
            <RichText value={part.quote} className={`font-display text-heading-small text-pretty ${tone.ink}`} />
          </blockquote>
          {(part.cite || part.role) && (
            <figcaption className={`mt-4 text-body-small ${tone.muted}`}>
              {part.cite && <span className={`font-medium ${tone.ink}`}>{part.cite}</span>}
              {part.cite && part.role && ' · '}
              {part.role}
            </figcaption>
          )}
        </figure>
      )
    case 'stats':
      return (
        <dl className={`grid gap-4 ${STAT_COLUMNS[part.stats.length] ?? ''} ${STRETCH}`}>
          {part.stats.map((stat, index) => (
            <div key={index} className={`flex flex-col p-card-padding text-left ${tone.surface}`}>
              <dt className={`order-2 mt-3 text-body-regular text-pretty ${tone.ink}`}>{stat.label}</dt>
              <dd className={`order-1 font-display text-heading-large font-black tabular-nums ${tone.ink}`}>{stat.value}</dd>
            </div>
          ))}
        </dl>
      )
    case 'buttons':
      return (
        <div className={`flex flex-wrap gap-3 ${center ? 'justify-center' : ''}`}>
          {part.buttons.map((button, index) => (
            <SiteLink key={index} href={button.link.href} className={button.style === 'outline' ? tone.outline : tone.primary}>
              {button.link.label}
            </SiteLink>
          ))}
        </div>
      )
    case 'cards':
      return (
        <ul className={`grid gap-4 sm:grid-cols-2 ${part.cardColumns === '2' ? '' : 'lg:grid-cols-3'} ${STRETCH}`}>
          {part.cards.map((card, index) => (
            <Card key={index} card={card} level={context.levels.get(at) ?? 2} context={context} />
          ))}
        </ul>
      )
  }
}

/** How two columns share the width from 768 px: evenly, or two thirds of the page's twelve to one side. */
const SPLITS = {
  even: { grid: 'md:grid-cols-2', left: '', right: '' },
  'wide-left': { grid: 'md:grid-cols-12', left: 'md:col-span-8', right: 'md:col-span-4' },
  'wide-right': { grid: 'md:grid-cols-12', left: 'md:col-span-4', right: 'md:col-span-8' },
} as const

/** A part at the top of a section: any of the kinds, or two columns of them, one level deep. */
export function Part({ part, at, context, gap }: { part: ComposerPart; at: string; context: PartContext; gap: string }) {
  if (part.kind !== 'columns') return <InnerPart part={part} at={at} context={context} />
  const split = SPLITS[part.split] ?? SPLITS.even
  const column = (side: 'left' | 'right') => (
    <div className={`grid content-start ${gap} ${split[side]} ${context.center ? 'justify-items-center' : 'justify-items-start'}`}>
      {part[side].map((inner, index) => (
        <InnerPart key={index} part={inner} at={`${at}.${side}.${index}`} context={context} />
      ))}
    </div>
  )
  return (
    <div className={`grid gap-10 ${split.grid} ${STRETCH}`}>
      {column('left')}
      {column('right')}
    </div>
  )
}
