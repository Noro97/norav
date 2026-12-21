import { useRef, type CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import { useReveal } from '@/hooks/useReveal'
import { useBlock } from '@/content/ContentProvider'
import { figureFrame } from '@/content/figure-frame'
import { DeviceCarousel } from './DeviceCarousel'
import { deviceSlides } from './deviceSlides'
import { figureSpans, type FigureSpan } from './figureSpans'
import { PageGrid } from '@/components/layout/PageGrid'
import { FORMAT_LINE, PROSE, RAISED, STACK_LINE } from '@/components/layout/section'
import { Arrow, ARROW_LINK, ArrowLink } from '@/components/ui/ArrowLink'
import { LazyLightbox, useLightbox } from './composer/LazyLightbox'
import { SystemDiagram } from '@/diagrams/SystemDiagram'
import { diagramFor } from '@/diagrams/registry'
import type { BlockComponentProps } from '@/content/blocks'
import type { CaseStudyStoryContent } from '@norav/content-schema'

/** The story's lines that are read first: what it is, and how it ended when that stands alone. */
const LEDE = 'max-w-[39.44em] text-body-large text-pretty text-tertiary-ink'
const PART_NAME = 'font-display text-heading-medium text-pretty text-tertiary-ink'
/** A panel: the system, and how it ended. */
const PANEL = `story-part min-w-0 p-card-padding ${RAISED}`

interface TextPartProps {
  label: string
  text: string
  /** Larger and brighter, for a part that stands without another beside it. */
  isLede?: boolean
  className?: string
}

/** A labelled part that is only words, its name over them. No text is no part either. */
function TextPart({ label, text, isLede = false, className = '' }: TextPartProps) {
  if (!text) return null
  return (
    <section className={`min-w-0 ${className}`}>
      <h2 className={PART_NAME}>{label}</h2>
      <p className={`mt-4 whitespace-pre-line ${isLede ? LEDE : PROSE}`}>{text}</p>
    </section>
  )
}

type Figure = CaseStudyStoryContent['figures'][number]

/** The site shows no video (owner, 2026-12-18). Versions up to 66 still hold clips, and one can be restored. */
const isStill = (figure: Figure & { video?: string }) => !figure.video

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
  /** Opens the picture large. */
  onOpen: (from: HTMLElement) => void
}

function CaseStudyFigure({ figure, span, onOpen }: CaseStudyFigureProps) {
  const frame = figureFrame(figure)
  return (
    <figure className={`${FIGURE} ${SPAN_CLASS[span]}`} style={{ '--figure-ratio': frame.aspectRatio } as CSSProperties}>
      {/* The owner's call (2026-12-16): a still opens full size, as the gallery's pictures do. */}
      <button type="button" aria-haspopup="dialog" className="block w-full cursor-zoom-in" onClick={(event) => onOpen(event.currentTarget)}>
        <img
          src={figure.image}
          alt={figure.alt}
          width={frame.width}
          height={frame.height}
          loading="lazy"
          decoding="async"
          // Holds the file's own frame before it arrives. Without it a lazy still is
          // zero high, and everything below it sits closer to the screen than it is.
          style={{ aspectRatio: frame.aspectRatio }}
          className={`w-full rounded-lg bg-tertiary-card${figure.portrait ? ' mx-auto max-h-[80vh] object-contain' : ''}`}
        />
      </button>
      {figure.caption && <figcaption className="mt-3 max-w-[39.44em] text-caption text-tertiary-muted">{figure.caption}</figcaption>}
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
 * One case study (owner, 2026-12-18): the title and what it is with the screens on their devices
 * beside them (owner, 2026-12-21), the numbers, the context and the problem beside the system they
 * live in, the decisions in columns, and how it ended. A part's name is over its words, so no
 * column stands empty.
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
    format,
    techStack,
    context,
    problem,
    diagram,
    diagramCaption,
    decisions,
    outcome,
    metrics,
    retro,
    links,
  } = block.content
  const figures = block.content.figures.filter(isStill)

  const written = [title, description, context, problem, outcome, retro].some(Boolean)
  const listed = [techStack, figures, decisions, metrics, links].some((rows) => rows.length > 0)
  if (!written && !listed) return null

  const hasHeader = Boolean(title || description || format) || techStack.length > 0
  const hasDiagram = diagramFor(diagram) !== undefined
  // The captures go on the devices; an upright one on its own stays in the grid under them.
  const { slides, rest } = deviceSlides(figures)
  const isBeside = hasHeader && slides.length > 0
  const spans = figureSpans(rest.map((index) => figures[index]!))
  const pictures = figures.map(({ image, alt, caption }) => ({ image, alt, caption: caption ?? '' }))
  // The page's H1 when the study opens the page; under a demo, the demo holds it.
  const Heading = first ? 'h1' : 'h2'

  return (
    // Opening the page, it clears the fixed menu as the other first sections do.
    // Under a demo, the demo's own padding is the gap.
    <article ref={sectionRef} className={first ? 'pt-36 pb-section-y md:pt-44' : 'pb-section-y'}>
      <PageGrid className="grid gap-16 lg:gap-24">
        {(hasHeader || slides.length > 0) && (
          <div className={`grid items-center gap-12${isBeside ? ' lg:grid-cols-12 lg:gap-8' : ''}`}>
            {hasHeader && (
              <header className={`min-w-0${isBeside ? ' lg:col-span-5' : ''}`}>
                {title && (
                  <Heading className="mb-6 last:mb-0 break-words font-display text-heading-display text-pretty text-tertiary-ink">{title}</Heading>
                )}
                {format && <p className={`mb-3 ${FORMAT_LINE}`}>{format}</p>}
                {description && <p className={LEDE}>{description}</p>}
                {techStack.length > 0 && (
                  <p className={`mt-5 break-words ${STACK_LINE}`}>{techStack.map((tech) => tech.name).join(' · ')}</p>
                )}
              </header>
            )}
            {slides.length > 0 && (
              <div className={`min-w-0${isBeside ? ' lg:col-span-7' : ''}`}>
                <DeviceCarousel figures={figures} slides={slides} isOpening={first} onOpen={lightbox.show} />
              </div>
            )}
          </div>
        )}
        {rest.length > 0 && (
          <div className="grid gap-10 md:grid-cols-12">
            {rest.map((index, place) => (
              <CaseStudyFigure
                key={index}
                figure={figures[index]!}
                span={spans[place] ?? 'row'}
                onOpen={(from) => lightbox.show(index, from)}
              />
            ))}
          </div>
        )}
        <LazyLightbox pictures={pictures} state={lightbox} />

        {metrics.length > 0 && (
          <dl className="story-part grid grid-cols-2 gap-x-6 gap-y-10 lg:grid-cols-4">
            {metrics.map((metric, index) => (
              <div key={index} className="flex min-w-0 flex-col">
                <dt className="order-2 mt-3 text-body-regular text-pretty break-words text-tertiary-muted">{metric.label}</dt>
                <dd className="order-1 font-display text-heading-xlarge font-black tabular-nums text-tertiary-ink">{metric.value}</dd>
              </div>
            ))}
          </dl>
        )}

        {(context || problem || hasDiagram) && (
          <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-8">
            {(context || problem) && (
              <div
                className={`story-part col-span-full grid gap-12 lg:grid-cols-2 lg:gap-8${hasDiagram ? ' xl:col-span-5 xl:grid-cols-1 xl:gap-12' : ''}`}
              >
                <TextPart label={t('caseStudy.context')} text={context} />
                <TextPart label={t('caseStudy.problem')} text={problem} />
              </div>
            )}
            {/* The system the problem lives in. An id the kit doesn't know draws nothing. */}
            {hasDiagram && (
              <SystemDiagram id={diagram} caption={diagramCaption} className={`${PANEL} col-span-full${context || problem ? ' xl:col-span-7' : ''}`} />
            )}
          </div>
        )}

        {decisions.length > 0 && (
          <section>
            <h2 className={`story-part ${PART_NAME}`}>{t('caseStudy.decisions')}</h2>
            {/* Not numbered on screen: choices with their costs, not steps in an order. */}
            <ol className={`mt-8 grid gap-x-8 gap-y-12 ${decisions.length % 3 === 0 ? 'lg:grid-cols-3' : 'lg:grid-cols-2'}`}>
              {decisions.map((decision, index) => (
                <li key={index} className="story-part min-w-0 border-t border-tertiary-ink/15 pt-6">
                  <h3 className="break-words font-display text-heading-small text-pretty text-tertiary-ink">{decision.title}</h3>
                  <p className={`mt-3 whitespace-pre-line ${PROSE}`}>{decision.body}</p>
                </li>
              ))}
            </ol>
          </section>
        )}

        {(outcome || retro || links.length > 0) && (
          <div className={`${PANEL} grid items-end gap-12 lg:grid-cols-12 lg:gap-8`}>
            <TextPart label={t('caseStudy.outcome')} text={outcome} isLede={!retro} className={`col-span-full self-start ${retro ? 'lg:col-span-6' : 'lg:col-span-8'}`} />
            <TextPart label={t('caseStudy.retro')} text={retro} className="col-span-full self-start lg:col-span-6" />
            {links.length > 0 && (
              <ul className={`flex flex-wrap gap-x-8 gap-y-2 col-span-full${retro ? '' : ' lg:col-span-4'}`}>
                {links.map((link, index) => (
                  <li key={index}>
                    <StoryLink href={link.href} label={link.label} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </PageGrid>
    </article>
  )
}
