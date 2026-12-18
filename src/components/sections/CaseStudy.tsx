import { useRef, type CSSProperties, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useReveal } from '@/hooks/useReveal'
import { useBlock } from '@/content/ContentProvider'
import { figureFrame } from '@/content/figure-frame'
import { DeviceCarousel } from './DeviceCarousel'
import { deviceSlides } from './deviceSlides'
import { figureSpans, type FigureSpan } from './figureSpans'
import { PageGrid } from '@/components/layout/PageGrid'
import { CLAIM, CLAIM_VALUE, CLAIMS, PAGE_TITLE, PROSE, SECTION_HEADING, STACK_LINE } from '@/components/layout/section'
import { Arrow, ARROW_LINK, ArrowLink } from '@/components/ui/ArrowLink'
import { VideoPlayer } from '@/components/ui/VideoPlayer'
import { LazyLightbox, useLightbox } from './composer/LazyLightbox'
import { SystemDiagram } from '@/diagrams/SystemDiagram'
import { diagramFor } from '@/diagrams/registry'
import type { BlockComponentProps } from '@/content/blocks'
import type { CaseStudyStoryContent } from '@norav/content-schema'

/**
 * A part of the story on the page's twelve columns, as `/about`'s roles are: its name in the
 * display face in the first four from 1024 px, and what it says in the other eight.
 */
const PART = 'story-part grid gap-4 lg:grid-cols-12 lg:gap-8'
const PART_NAME = 'font-display text-heading-medium text-balance text-tertiary-ink lg:col-span-4'
const PART_BODY = 'min-w-0 lg:col-span-8'
/** Something that belongs under a part's words without a name of its own: in the right eight columns. */
const UNDER = 'grid lg:grid-cols-12 lg:gap-8'
const UNDER_BODY = 'story-part min-w-0 lg:col-span-8 lg:col-start-5'

function Part({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section className={PART}>
      <h2 className={PART_NAME}>{label}</h2>
      <div className={PART_BODY}>{children}</div>
    </section>
  )
}

/** A labelled part that is only words. No text is no part either. */
function TextPart({ label, text }: { label: string; text: string }) {
  if (!text) return null
  return (
    <Part label={label}>
      <p className={`whitespace-pre-line ${PROSE}`}>{text}</p>
    </Part>
  )
}

type Figure = CaseStudyStoryContent['figures'][number]

const SPAN_CLASS: Record<FigureSpan, string> = {
  row: 'md:col-span-12',
  'pair-wide': 'md:col-span-9',
  'pair-narrow': 'md:col-span-3',
  third: 'md:col-span-4',
}

/**
 * From 1024 px a figure is no taller than three quarters of the screen (owner, 2026-12-16):
 * narrower than its column when its own ratio would take it past that, and centred in it.
 */
const FIGURE = 'story-part min-w-0 lg:mx-auto lg:max-w-[calc(75svh*var(--figure-ratio))]'

interface CaseStudyFigureProps {
  figure: Figure
  span: FigureSpan
  /** Opens the still large; a clip plays where it is. */
  onOpen?: (from: HTMLElement) => void
}

function CaseStudyFigure({ figure, span, onOpen }: CaseStudyFigureProps) {
  const frame = figureFrame(figure)
  return (
    <figure className={`${FIGURE} ${SPAN_CLASS[span]}`} style={{ '--figure-ratio': frame.aspectRatio } as CSSProperties}>
      {figure.video ? (
        <VideoPlayer
          src={figure.video}
          poster={figure.image}
          alt={figure.alt}
          portrait={figure.portrait}
          autoplay={figure.autoplay}
          aspectRatio={frame.aspectRatio}
        />
      ) : (
        // The owner's call (2026-12-16): a still opens full size, as the gallery's pictures do.
        <button type="button" aria-haspopup="dialog" className="block w-full cursor-zoom-in" onClick={(event) => onOpen?.(event.currentTarget)}>
          <img
            src={figure.image}
            alt={figure.alt}
            width={frame.width}
            height={frame.height}
            loading="lazy"
            decoding="async"
            // Holds the file's own frame before it arrives. Without it a lazy still is
            // zero high, and everything below it, an autoplay clip included, sits
            // closer to the screen than it is.
            style={{ aspectRatio: frame.aspectRatio }}
            className={`w-full rounded-lg bg-tertiary-card${figure.portrait ? ' mx-auto max-h-[80vh] object-contain' : ''}`}
          />
        </button>
      )}
      {figure.caption && <figcaption className="mt-3 max-w-[35.96em] text-caption text-tertiary-muted">{figure.caption}</figcaption>}
    </figure>
  )
}

/** A link at the end of the story: a page of this site in the same tab, anything else in a new one. */
function StoryLink({ href, label }: { href: string; label: string }) {
  if (!/^https?:\/\//.test(href)) return <ArrowLink href={href}>{label}</ArrowLink>
  return (
    <a href={href} target="_blank" rel="noreferrer" className={ARROW_LINK}>
      <span className="underline-offset-4 group-hover:underline">{label}</span> <Arrow />
    </a>
  )
}

/**
 * One case study, top to bottom: context, the problem and its system, the footage, the
 * decisions, what came of it, and what you'd do differently.
 *
 * Every part hides when it has nothing in it, and a study with nothing written
 * renders nothing at all. Repeatable, so it reads its own row by id. Its eyebrow
 * (`sectionLabel`) isn't drawn: in comp B the title says what the page is.
 */
export function CaseStudy({ blockId, first }: BlockComponentProps) {
  const block = useBlock<CaseStudyStoryContent>('case_study', blockId)
  const { t } = useTranslation('projects')
  const sectionRef = useRef<HTMLElement>(null)
  const lightbox = useLightbox()

  useReveal(sectionRef, '.story-part')

  if (!block) return null
  const {
    title,
    description,
    techStack,
    context,
    problem,
    diagram,
    diagramCaption,
    figures,
    decisions,
    outcome,
    metrics,
    retro,
    links,
  } = block.content

  const written = [title, description, context, problem, outcome, retro].some(Boolean)
  const listed = [techStack, figures, decisions, metrics, links].some((rows) => rows.length > 0)
  if (!written && !listed) return null

  const hasHeader = title || description || techStack.length > 0
  // The captures go on the devices; the clips, and an upright still on its own, stay in the grid under them.
  const { slides, rest } = deviceSlides(figures)
  const spans = figureSpans(rest.map((index) => figures[index]!))
  // The stills, in order, for the lightbox to step through; a clip isn't one of them.
  const stills = figures.flatMap((figure, index) => (figure.video ? [] : [{ index, picture: { image: figure.image, alt: figure.alt, caption: figure.caption ?? '' } }]))
  const openStill = (figure: number, from: HTMLElement) => lightbox.show(stills.findIndex((still) => still.index === figure), from)
  // The page's H1 when the study opens the page; under a demo, the demo holds it.
  const Heading = first ? 'h1' : 'h2'

  return (
    // Opening the page, it clears the fixed menu as the other first sections do.
    // Under a demo, the demo's own padding is the gap.
    <article ref={sectionRef} className={first ? 'pt-36 pb-section-y md:pt-44' : 'pb-section-y'}>
      <PageGrid className="grid gap-16 lg:gap-24">
        {hasHeader && (
          <header>
            {title && <Heading className={`break-words ${first ? PAGE_TITLE : SECTION_HEADING}`}>{title}</Heading>}
            {description && <p className="max-w-[26.68em] text-body-large text-pretty text-tertiary-muted">{description}</p>}
            {techStack.length > 0 && (
              <p className={`mt-5 break-words ${STACK_LINE}`}>{techStack.map((tech) => tech.name).join(' · ')}</p>
            )}
          </header>
        )}

        <TextPart label={t('caseStudy.context')} text={context} />
        <TextPart label={t('caseStudy.problem')} text={problem} />
        {/* The system the problem lives in, under its words. An id the kit doesn't know draws nothing. */}
        {diagramFor(diagram) && (
          <div className={UNDER}>
            <SystemDiagram id={diagram} caption={diagramCaption} className={UNDER_BODY} />
          </div>
        )}

        {slides.length > 0 && <DeviceCarousel figures={figures} slides={slides} onOpen={openStill} />}
        {rest.length > 0 && (
          <div className="grid gap-10 md:grid-cols-12">
            {rest.map((index, place) => (
              <CaseStudyFigure
                key={index}
                figure={figures[index]!}
                span={spans[place] ?? 'row'}
                onOpen={(from) => openStill(index, from)}
              />
            ))}
          </div>
        )}
        <LazyLightbox pictures={stills.map((still) => still.picture)} state={lightbox} />

        {decisions.length > 0 && (
          // Not numbered on screen: three choices with their costs, not steps in an order.
          <Part label={t('caseStudy.decisions')}>
            <ol className="grid gap-10">
              {decisions.map((decision, index) => (
                <li key={index}>
                  <h3 className="break-words font-display text-heading-small text-balance text-tertiary-ink">{decision.title}</h3>
                  <p className={`mt-3 whitespace-pre-line ${PROSE}`}>{decision.body}</p>
                </li>
              ))}
            </ol>
          </Part>
        )}

        <TextPart label={t('caseStudy.outcome')} text={outcome} />

        {metrics.length > 0 && (
          <div className={UNDER}>
            <dl className={`${UNDER_BODY} ${CLAIMS}`}>
              {metrics.map((metric, index) => (
                <div key={index} className={CLAIM}>
                  <dt className="min-w-0 text-pretty">{metric.label}</dt>
                  <dd className={CLAIM_VALUE}>{metric.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}

        <TextPart label={t('caseStudy.retro')} text={retro} />

        {links.length > 0 && (
          <div className={UNDER}>
            <ul className={`${UNDER_BODY} flex flex-wrap gap-x-8 gap-y-2`}>
              {links.map((link, index) => (
                <li key={index}>
                  <StoryLink href={link.href} label={link.label} />
                </li>
              ))}
            </ul>
          </div>
        )}
      </PageGrid>
    </article>
  )
}
