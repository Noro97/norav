import { Fragment, lazy, Suspense } from 'react'
import { Link } from 'react-router'
import { useBlock } from '@/content/ContentProvider'
import { toneOf } from '@/content/accent'
import type { HeroContent, HeroSettings } from '@norav/content-schema'

// The drawing's code, and the scheduling of its motion with it, comes in a chunk
// of its own. The prerendered page already shows the drawing, and React keeps
// that markup until the chunk has come, so the entry carries none of it.
const SystemsStack = lazy(async () => ({ default: (await import('./hero/SystemsStack')).SystemsStack }))

/** Where the drawing sits, from 1024 px. */
const DRAWING_BOX = 'hidden lg:block lg:self-center w-[clamp(15rem,22vw,20rem)]'

/** Segments are space-joined, except one that opens with punctuation. */
function needsLeadingSpace(text: string): boolean {
  return !/^[.,;:!?)\]]/.test(text)
}

/** A route stays in the app; anything else is an ordinary link. */
function Action({ href, className, children }: { href: string; className: string; children: React.ReactNode }) {
  return href.startsWith('/') ? (
    <Link to={href} className={className}>
      {children}
    </Link>
  ) : (
    <a href={href} className={className}>
      {children}
    </a>
  )
}

/**
 * The first screen, and the LCP element, so nothing in it moves or waits.
 *
 * A screener should get who, at what level, what proof and how to reach me
 * without scrolling: the name and role, the thesis as the one H1, a line of
 * proof with its sources, two ways forward, and whether I'm available.
 */
export function HeroSection() {
  const hero = useBlock<HeroContent, HeroSettings>('hero')
  if (!hero) return null
  const { content } = hero

  return (
    <section className="relative px-gutter-x pt-36 pb-20 md:pt-44 md:pb-28">
      <div className="w-full max-w-content mx-auto">
        <p className="text-body-regular text-tertiary-ink/70 max-w-3xl">{content.eyebrow}</p>

        <h1 className="hero-title font-display text-heading-display font-black text-tertiary-ink mt-6 max-w-[6.656em] text-balance leading-[0.98] tracking-[-0.02em]">
          {content.headline.map((run, index) =>
            toneOf(run.accent) === 'highlight' ? (
              // Set apart on its own line, in the quieter tone, rather than in
              // the accent: the thesis is one sentence, and the colour is spent
              // on the button below.
              <Fragment key={index}>
                {/* The space keeps the words apart for a screen reader; the line break is visual. */}
                {index > 0 ? ' ' : ''}
                <span className="block text-tertiary-ink/55">{run.text}</span>
              </Fragment>
            ) : (
              <Fragment key={index}>
                {index > 0 && needsLeadingSpace(run.text) ? ' ' : ''}
                {run.text}
              </Fragment>
            ),
          )}
        </h1>

        {/* From 1024 px the drawing sits beside everything under the thesis, so
            the H1 keeps its width and its wrapping. Below that both wrappers are
            display:contents, so the text lays out, and shifts as the fonts swap,
            exactly as it would without them, and the drawing is display:none,
            so its motion is never fetched. */}
        <div className="contents lg:grid lg:grid-cols-[minmax(0,1fr)_auto] lg:items-start lg:gap-x-16">
          <div className="contents lg:block">
            {content.sub && (
              <p className="mt-8 text-body-large text-tertiary-ink/70 max-w-[34.8em] leading-relaxed">{content.sub}</p>
            )}

            {(content.primaryLabel || content.secondaryLabel) && (
              <div className="mt-10 flex flex-wrap items-center gap-3">
                {content.primaryLabel && (
                  <Action
                    href={content.primaryHref}
                    className="press inline-flex items-center rounded-full bg-primary-500 px-6 py-3 text-body-small font-semibold text-primary-fg transition-colors duration-quick hover:bg-primary-600"
                  >
                    {content.primaryLabel}
                  </Action>
                )}
                {content.secondaryLabel && content.secondaryHref && (
                  <Action
                    href={content.secondaryHref}
                    className="press inline-flex items-center rounded-full border border-tertiary-ink/20 px-6 py-3 text-body-small font-semibold text-tertiary-ink transition-colors duration-quick hover:border-tertiary-ink/50"
                  >
                    {content.secondaryLabel}
                  </Action>
                )}
              </div>
            )}

            {content.availability && (
              <p className="mt-8 flex items-start gap-2.5 text-body-small text-tertiary-ink/70">
                <span aria-hidden="true" className="mt-[0.45em] h-2 w-2 shrink-0 rounded-full bg-status-success" />
                {content.availability}
              </p>
            )}
          </div>

          {/* A visit from another page renders before the chunk has come, so it
              holds the drawing's box: 240 by 260, the drawing's viewBox. */}
          <Suspense fallback={<div className={`${DRAWING_BOX} aspect-[12/13]`} />}>
            <SystemsStack className={DRAWING_BOX} />
          </Suspense>
        </div>
      </div>
    </section>
  )
}
