import { Fragment, lazy, Suspense, type ComponentType } from 'react'
import { PageGrid } from '@/components/layout/PageGrid'
import { SiteLink } from '@/components/navigation/SiteLink'
import { BUTTON_OUTLINE, BUTTON_PRIMARY } from '@/components/ui/button'
import { useBlock } from '@/content/ContentProvider'
import { toneOf } from '@/content/accent'
import { focusBeside, focusStyle } from '@/content/focus'
import { heroFigure, splitEyebrow } from '@/content/hero'
import { useProfile } from '@/content/useProfile'
import type { HeroContent, HeroSettings } from '@norav/content-schema'

/** Out of the entry chunk, which the first paint waits for. A scene that fails to load leaves the words and the picture. */
const HeroScene = lazy<ComponentType>(() => import('./HeroScene').catch(() => ({ default: () => null })))

/** Every line of words beside the photo: the full width on a phone, then seven columns, clear of the face. */
const TEXT = 'col-span-12 sm:col-span-7'

/** What the robot's picture is drawn at, for `srcset`: a third of a phone, then the frame `.hero-photo` gives it. */
const FIGURE_SIZES = '(min-width: 1024px) min(55.8vw - 141px, 720px), (min-width: 640px) 41vw, 34vw'

/** Segments are space-joined, except one that opens with punctuation. */
function needsLeadingSpace(text: string): boolean {
  return !/^[.,;:!?)\]]/.test(text)
}

/**
 * The first screen as comp B draws it (D5): the name like a title card beside a figure, the role and
 * whether I'm open to work, the thesis as the one H1, a line of proof, two ways forward. None of it
 * waits, and only what stands behind the words moves: on a phone the words are the LCP.
 *
 * The figure is the robot (`heroFigure`), a decoration with no name for a screen reader, or the photo
 * the block names. From 640 px it stands at the right edge under the fixed nav and fades into the
 * ground at the bottom (`.hero` and `.hero-photo` in src/index.css); below that it stands in the grid
 * beside the role. It asks at low priority, so it never comes ahead of the words.
 */
export function HeroSection() {
  const hero = useBlock<HeroContent, HeroSettings>('hero')
  const profile = useProfile()
  if (!hero) return null
  const { content } = hero
  const { name, role } = splitEyebrow(content.eyebrow)
  const { isRobot, ...photo } = heroFigure(content.photo)

  return (
    <section className="hero">
      <Suspense fallback={null}>
        {/* Keyed, because a publish can change who stands here while the page is open, and the scene looks once. */}
        <HeroScene key={photo.src} />
      </Suspense>
      <PageGrid columns>
        {name.length > 0 && (
          <p className="hero-name col-span-12 font-display text-heading-display uppercase text-tertiary-ink">
            {name.join(' ')}
          </p>
        )}

        <div className="col-span-8 mt-5 grid gap-2.5 self-center sm:col-span-7">
          {role && <p className="text-body-regular leading-snug font-semibold text-tertiary-ink">{role}</p>}
          {content.availability && (
            <p className="flex gap-2.5 text-body-small text-tertiary-ink/80">
              <span aria-hidden="true" className="mt-[0.45em] h-2 w-2 shrink-0 rounded-full bg-secondary-500" />
              {content.availability}
            </p>
          )}
        </div>

        <h1 className={`${TEXT} mt-[clamp(1.25rem,4svh,3rem)] font-display text-heading-thesis text-pretty text-tertiary-ink`}>
          {content.headline.map((run, index) => (
            <Fragment key={index}>
              {index > 0 && needsLeadingSpace(run.text) ? ' ' : ''}
              {/* The quieter ink, not the accent: coral is for actions (D5). */}
              {toneOf(run.accent) === 'highlight' ? <span className="text-tertiary-ink/80">{run.text}</span> : run.text}
            </Fragment>
          ))}
        </h1>

        {content.sub && (
          <p className={`${TEXT} mt-5 max-w-[35.96em] text-body-small text-pretty text-tertiary-ink/80 sm:text-body-regular`}>{content.sub}</p>
        )}

        {(content.primaryLabel || content.secondaryLabel) && (
          <div className={`${TEXT} mt-6 flex flex-wrap gap-3`}>
            {content.primaryLabel && content.primaryHref && (
              <SiteLink href={content.primaryHref} className={BUTTON_PRIMARY}>
                {content.primaryLabel}
              </SiteLink>
            )}
            {content.secondaryLabel && content.secondaryHref && (
              <SiteLink href={content.secondaryHref} className={BUTTON_OUTLINE}>
                {content.secondaryLabel}
              </SiteLink>
            )}
          </div>
        )}

        <div className="hero-photo" data-robot={isRobot || undefined}>
          <img
            src={photo.src}
            srcSet={photo.srcSet}
            sizes={photo.srcSet ? FIGURE_SIZES : undefined}
            alt={isRobot ? '' : name.length > 0 ? name.join(' ') : profile.name}
            decoding="async"
            fetchPriority="low"
            style={focusStyle(focusBeside(content, 'photo'))}
          />
        </div>
      </PageGrid>
    </section>
  )
}
