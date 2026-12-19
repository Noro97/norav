import { PageGrid } from '@/components/layout/PageGrid'
import { SectionHead } from '@/components/layout/SectionHead'
import { RAISED, sectionSpace } from '@/components/layout/section'
import { ICON_BUTTON } from '@/components/ui/button'
import { ContactGlyph } from '@/components/ui/ContactGlyph'
import { useBlock, useContent } from '@/content/ContentProvider'
import type { BlockComponentProps } from '@/content/blocks'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { useReveal } from '@/hooks/useReveal'
import { useSnapTrack } from '@/hooks/useSnapTrack'
import type { Locale, TestimonialsContent, TestimonialsSettings } from '@norav/content-schema'

type Quote = TestimonialsContent['quotes'][number]

/** One voice alone reads as a favour, so the section waits for a second. */
const FEWEST_SHOWN = 2

interface Words {
  profile: (name: string) => string
  goTo: (place: number, total: number) => string
  marks: readonly [open: string, close: string]
}
const WORDS: Record<Locale, Words> = {
  en: { profile: (name) => `${name} on LinkedIn`, goTo: (place, total) => `Quote ${place} of ${total}`, marks: ['“', '”'] },
  ru: { profile: (name) => `${name} в LinkedIn`, goTo: (place, total) => `Отзыв ${place} из ${total}`, marks: ['«', '»'] },
}

/** Tailwind's `md`, from which the cards stand side by side. */
const SIDE_BY_SIDE = '(min-width: 768px)'
/** A card's width while the cards scroll, short of the screen's so the next one shows. A grid ignores it. */
const SLIDE = { flexBasis: 'min(82vw, 24rem)' }

/** A quote counts only with a person behind it: a name and what they do. */
const isSigned = ({ author, role }: Quote): boolean => author.trim() !== '' && role.trim() !== ''

const initials = (name: string): string =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join('')

function Card({ quote, words }: { quote: Quote; words: Words }) {
  const profile = words.profile(quote.author)
  const [open, close] = words.marks
  return (
    <figure className={`flex w-full flex-col p-card-padding ${RAISED}`}>
      {quote.tag && (
        <p className="mb-6 self-start rounded-full border border-tertiary-ink/25 px-3 py-1 font-mono text-caption text-tertiary-ink">
          {quote.tag}
        </p>
      )}
      <blockquote className="mb-10 text-body-regular text-pretty text-tertiary-ink">
        {open}
        {quote.quote}
        {close}
      </blockquote>
      <figcaption className="mt-auto flex items-center gap-3">
        <span
          aria-hidden="true"
          className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-tertiary-ink/25 font-mono text-caption text-tertiary-ink"
        >
          {initials(quote.author)}
        </span>
        <span className="min-w-0 flex-1 text-body-small break-words text-tertiary-muted">
          <span className="block font-semibold text-tertiary-ink">{quote.author}</span>
          <span className="block">{quote.role}</span>
          {quote.company && <span className="block">{quote.company}</span>}
        </span>
        {quote.linkedin && (
          <a
            href={quote.linkedin}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={profile}
            title={profile}
            className={`shrink-0 ${ICON_BUTTON}`}
          >
            <ContactGlyph kind="linkedin" />
          </a>
        )}
      </figcaption>
    </figure>
  )
}

/**
 * What people I've worked with say (owner, 2026-12-19): cards side by side on a computer, and on
 * a phone one at a time, with the next showing beside it and a dot for each. The list scrolls and
 * snaps by itself, so a finger and the arrow keys move it; nothing moves on its own. A quote with
 * no name or no role isn't drawn, and the section isn't with fewer than two that have both.
 */
export function Testimonials({ blockId, first }: BlockComponentProps) {
  const block = useBlock<TestimonialsContent, TestimonialsSettings>('testimonials', blockId)
  const quotes = block?.content.quotes.filter(isSigned) ?? []
  if (!block || quotes.length < FEWEST_SHOWN) return null
  const { title, description } = block.content

  return (
    <section className={sectionSpace(first)}>
      <PageGrid>
        <SectionHead title={title} intro={description} first={first} />
        <Cards quotes={quotes} label={title} />
      </PageGrid>
    </section>
  )
}

function Cards({ quotes, label }: { quotes: readonly Quote[]; label: string }) {
  const words = WORDS[useContent().locale]
  const { track, current, goTo, onKeyDown } = useSnapTrack(quotes.length)
  const isSideBySide = useMediaQuery(SIDE_BY_SIDE)
  useReveal(track)

  return (
    <>
      <ul
        ref={track}
        // Side by side there is nothing to scroll, so nothing to stop at either.
        tabIndex={isSideBySide ? undefined : 0}
        aria-label={label}
        onKeyDown={isSideBySide ? undefined : onKeyDown}
        className={`scrollbar-hidden relative -mx-gutter-x flex snap-x snap-mandatory scroll-px-gutter-x gap-4 overflow-x-auto px-gutter-x pb-6 md:grid md:grid-cols-2 md:overflow-visible md:pb-0 ${quotes.length > 2 ? 'lg:grid-cols-3' : ''}`}
      >
        {quotes.map((quote, index) => (
          <li key={index} className="flex shrink-0 snap-start" style={SLIDE}>
            <Card quote={quote} words={words} />
          </li>
        ))}
      </ul>
      <div className="flex justify-center md:hidden">
        {quotes.map((_quote, index) => (
          <button
            key={index}
            type="button"
            aria-label={words.goTo(index + 1, quotes.length)}
            aria-current={index === current ? 'true' : undefined}
            onClick={() => goTo(index)}
            className="inline-flex h-12 w-8 items-center justify-center"
          >
            <span
              aria-hidden="true"
              className={`h-2 w-2 rounded-full transition-colors duration-quick ${index === current ? 'bg-tertiary-ink' : 'bg-tertiary-ink/40'}`}
            />
          </button>
        ))}
      </div>
    </>
  )
}
