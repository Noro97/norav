import { useMemo } from 'react'
import { Link } from 'react-router'
import { useBlock, useContent } from '@/content/ContentProvider'
import { hrefFor } from '@/content/routing'
import { workCards, type WorkCard } from '@/content/work'
import { Schematic } from '@/diagrams/schematic/Schematic'
import { specFor } from '@/diagrams/specs'
import { Enhance } from '@/motion/Enhance'
import type { BlockComponentProps } from '@/content/blocks'
import type { WorkIndexContent, WorkIndexSettings } from '@norav/content-schema'

/** The schematics' motion, a chunk of its own that comes once the list is near. */
const loadSchematicMotion = () => import('@/diagrams/schematic/motion')

/**
 * A schematic runs for a mouse or for keyboard focus, so a touch screen never
 * fetches its motion, and neither does a reader who asked for less motion: the
 * gentle form moves nothing.
 */
const pointerHovers = () =>
  window.matchMedia('(hover: hover) and (pointer: fine)').matches &&
  !window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** A row's picture: a 16:10 box that keeps its place whatever it holds, the Lab cards' frame. */
const PICTURE_BOX =
  'relative mt-5 aspect-[16/10] w-full max-w-xs overflow-hidden rounded-2xl border border-tertiary-ink/[0.08] bg-tertiary-shade'

/**
 * Case studies or live demos, as an index: one row per page, the title on the
 * left and what it is on the right, ruled like a table of contents rather than
 * dealt out as cards. The whole row is the link.
 */
export function WorkIndex({ blockId, first }: BlockComponentProps) {
  const block = useBlock<WorkIndexContent, WorkIndexSettings>('work_index', blockId)
  const { snapshot, locale } = useContent()
  const items = block?.content.items
  const cards = useMemo(() => workCards(snapshot, (items ?? []).map((item) => item.page)), [snapshot, items])
  // A list whose pages are all unpublished is a heading over nothing.
  if (!block || cards.length === 0) return null
  const { content } = block
  const Heading = first ? 'h1' : 'h2'
  const CardHeading = first ? 'h2' : 'h3'
  const drawsSchematics = cards.some((card) => specFor(card.diagram))
  const list = (
    <ul className="mt-10 border-t border-tertiary-ink/15">
      {cards.map((card) => (
        <WorkRow
          key={card.page}
          card={card}
          href={hrefFor(card.page, locale)}
          label={content.cardLabel}
          cta={content.ctaLabel}
          CardHeading={CardHeading}
        />
      ))}
    </ul>
  )

  return (
    <section className={`relative px-gutter-x ${first ? 'pt-36 md:pt-44' : 'pt-20 md:pt-28'} pb-8`}>
      <div className="w-full max-w-content mx-auto">
        <div className="max-w-3xl">
          {content.sectionLabel && <p className="label-mono">{content.sectionLabel}</p>}
          <Heading
            className={`font-display font-black text-tertiary-ink mt-3 text-balance ${first ? 'text-heading-xlarge' : 'text-heading-large'}`}
          >
            {content.title}
          </Heading>
          {content.intro && (
            <p className="mt-4 text-body-regular text-tertiary-ink/70 max-w-[60ch] leading-relaxed">{content.intro}</p>
          )}
        </div>

        {drawsSchematics ? (
          <Enhance load={loadSchematicMotion} when={pointerHovers}>
            {list}
          </Enhance>
        ) : (
          list
        )}
      </div>
    </section>
  )
}

interface WorkRowProps {
  card: WorkCard
  href: string
  label: string
  cta: string
  CardHeading: 'h2' | 'h3'
}

/** One row: the title and its picture on the left, what it is on the right. The whole row is the link. */
function WorkRow({ card, href, label, cta, CardHeading }: WorkRowProps) {
  return (
    <li className="group relative grid gap-3 border-b border-tertiary-ink/15 py-7 md:grid-cols-12 md:gap-8 md:py-9">
      <div className="md:col-span-4">
        {label && <p className="text-caption text-tertiary-ink/55">{label}</p>}
        <CardHeading className="mt-1 font-display text-heading-small font-black text-tertiary-ink break-words">
          {/* The row's one link: its box covers the row, so the whole
              row answers a click, and a screen reader hears the title. */}
          <Link to={href} className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none">
            {card.title}
          </Link>
        </CardHeading>
        {specFor(card.diagram) && (
          <div data-work-picture="" className={PICTURE_BOX}>
            <div className="absolute inset-0 p-4">
              <Schematic id={card.diagram} />
            </div>
          </div>
        )}
      </div>
      <div className="md:col-span-8">
        {card.description && (
          <p className="text-body-regular text-tertiary-ink/70 max-w-[62ch] leading-relaxed break-words">{card.description}</p>
        )}
        {card.stack.length > 0 && <p className="mt-3 text-caption text-tertiary-ink/55">{card.stack.join(' · ')}</p>}
        <p
          aria-hidden="true"
          className="mt-4 text-body-small font-semibold text-primary-400 transition-colors duration-quick group-hover:text-tertiary-ink"
        >
          {cta}
        </p>
      </div>
      {/* The focus ring goes round the row the link covers, not the title. */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -inset-x-3 inset-y-1 rounded-lg opacity-0 outline outline-2 outline-primary-400 group-has-[:focus-visible]:opacity-100"
      />
    </li>
  )
}
