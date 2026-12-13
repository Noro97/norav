import { Fragment } from 'react'
import { PageGrid } from '@/components/layout/PageGrid'
import { SiteLink } from '@/components/navigation/SiteLink'
import { useBlock } from '@/content/ContentProvider'
import { toneOf } from '@/content/accent'
import { heroPhoto, splitEyebrow } from '@/content/hero'
import { useProfile } from '@/content/useProfile'
import type { HeroContent, HeroSettings } from '@norav/content-schema'

/** Every line of words beside the photo: the full width on a phone, then seven columns, clear of the face. */
const TEXT = 'col-span-12 sm:col-span-7'

/** What the photo is drawn at, for `srcset`: a third of a phone, then the box it bleeds into. */
const PHOTO_SIZES = '(min-width: 1024px) min(50vw, 760px), (min-width: 640px) 56vw, 34vw'

/** Comp B's 50 px button: a 1 px border, 16 px of padding and a 16 px line. */
const BUTTON = 'press inline-flex items-center rounded-md border px-6 py-4 type-button transition-colors duration-quick'

/** Segments are space-joined, except one that opens with punctuation. */
function needsLeadingSpace(text: string): boolean {
  return !/^[.,;:!?)\]]/.test(text)
}

/**
 * The first screen as comp B draws it (D5): the name like a title card beside the portrait,
 * the role and whether I'm open to work, the thesis as the one H1, a line of proof, two ways
 * forward. Nothing in it moves or waits: on a phone its words are the LCP.
 *
 * From 640 px the portrait bleeds off the right edge and runs under the fixed nav, fading into
 * the ground at its left and bottom edges (`.hero` and `.hero-photo` in src/index.css); below that it stands
 * in the grid beside the role. It asks at low priority, so it never comes ahead of the words.
 */
export function HeroSection() {
  const hero = useBlock<HeroContent, HeroSettings>('hero')
  const profile = useProfile()
  if (!hero) return null
  const { content } = hero
  const { name, role } = splitEyebrow(content.eyebrow)
  const photo = heroPhoto(content.photo)

  return (
    <section className="hero">
      <PageGrid columns>
        {name.length > 0 && (
          <p className="hero-name col-span-12 font-display text-heading-display uppercase text-tertiary-ink">
            {name.map((word, index) => (
              <Fragment key={index}>
                {/* The space keeps the words apart for a screen reader; each line is a block. */}
                {index > 0 ? ' ' : ''}
                <span className="block">{word}</span>
              </Fragment>
            ))}
          </p>
        )}

        <div className="col-span-8 mt-5 grid gap-2.5 self-center sm:col-span-7 lg:mt-8">
          {role && <p className="text-body-regular leading-snug font-semibold text-tertiary-ink">{role}</p>}
          {content.availability && (
            <p className="flex max-w-[26.68em] gap-2.5 text-body-small text-tertiary-muted">
              <span aria-hidden="true" className="mt-[0.45em] h-2 w-2 shrink-0 rounded-full bg-secondary-500" />
              {content.availability}
            </p>
          )}
        </div>

        <h1 className={`${TEXT} mt-stack max-w-[6.97em] font-display text-heading-thesis text-balance text-tertiary-ink`}>
          {content.headline.map((run, index) => (
            <Fragment key={index}>
              {index > 0 && needsLeadingSpace(run.text) ? ' ' : ''}
              {/* The quieter ink, not the accent: coral is for actions (D5). */}
              {toneOf(run.accent) === 'highlight' ? <span className="text-tertiary-muted">{run.text}</span> : run.text}
            </Fragment>
          ))}
        </h1>

        {content.sub && (
          <p className={`${TEXT} mt-5 max-w-[26.68em] text-body-regular text-pretty text-tertiary-muted`}>{content.sub}</p>
        )}

        {(content.primaryLabel || content.secondaryLabel) && (
          <div className={`${TEXT} mt-8 flex flex-wrap gap-3`}>
            {content.primaryLabel && content.primaryHref && (
              <SiteLink href={content.primaryHref} className={`${BUTTON} border-transparent bg-primary-500 text-primary-fg hover:bg-primary-400`}>
                {content.primaryLabel}
              </SiteLink>
            )}
            {content.secondaryLabel && content.secondaryHref && (
              <SiteLink
                href={content.secondaryHref}
                className={`${BUTTON} border-tertiary-ink/40 text-tertiary-ink hover:border-tertiary-ink hover:bg-tertiary-ink/[0.06]`}
              >
                {content.secondaryLabel}
              </SiteLink>
            )}
          </div>
        )}

        <div className="hero-photo">
          <img
            src={photo.src}
            srcSet={photo.srcSet}
            sizes={photo.srcSet ? PHOTO_SIZES : undefined}
            alt={name.length > 0 ? name.join(' ') : profile.name}
            decoding="async"
            fetchPriority="low"
          />
        </div>
      </PageGrid>
    </section>
  )
}
