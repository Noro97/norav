import { useRef } from 'react'
import { useLocation } from 'react-router'
import { useBlock, useCollection } from '@/content/ContentProvider'
import { focusBeside } from '@/content/focus'
import { useReveal } from '@/hooks/useReveal'
import type { BlockComponentProps } from '@/content/blocks'
import type { LabTeaserContent, LabTeaserSettings } from '@norav/content-schema'
import { LAB_INDEX_PATH } from '@norav/content-schema/lab-pages'
import { LabCard, type LabRow } from './lab/LabCard'
import { LabSpecimen } from './lab-specimen/LabSpecimen'
import { SpecimenPoster } from './lab-specimen/SpecimenPoster'

const LINK = 'text-body-small font-semibold text-primary-400 underline-offset-4 hover:underline'

/**
 * The Lab in the footer: the drawn specimen, still and small, the teaser's line,
 * and one link in. The whole card is that link, and its ring shows when the link
 * has focus. It loads nothing: no exhibit, no clip, no canvas.
 *
 * The `site` page puts it between the footer's links and the terminal
 * (migration 0051), which is where it reads. From 1280 px it takes the last four
 * of the footer's twelve columns, in the first row, beside the links' eight;
 * below that it runs the full width under them, the poster and the words on the
 * links' own columns from 640 px. The Lab's own pages leave it out: it would
 * invite the reader to where they are.
 */
function LabFooterCard({ content, href }: { content: LabTeaserContent; href: string }) {
  const { pathname } = useLocation()
  if (pathname === LAB_INDEX_PATH || pathname.startsWith(`${LAB_INDEX_PATH}/`)) return null
  return (
    <div className="group relative col-span-full grid grid-cols-subgrid content-start gap-y-4 xl:col-span-4 xl:col-start-9 xl:row-start-1">
      <SpecimenPoster className="col-span-full h-auto w-full max-w-48 text-tertiary-muted sm:col-span-6 lg:col-span-4 xl:col-span-full transition-colors duration-quick group-hover:text-primary-500 group-has-[:focus-visible]:text-primary-500" />
      <div className="col-span-full sm:col-span-6 lg:col-span-8 xl:col-span-full">
        <p className="font-display text-heading-small text-tertiary-ink text-balance">{content.title}</p>
        {content.description && <p className="mt-2 max-w-[34.8em] text-body-small text-tertiary-muted">{content.description}</p>}
        {/* A plain link, which useRouterLinks routes: the Lab's index is a page of this site. */}
        <a
          href={href}
          className="mt-3 inline-flex items-center gap-1.5 text-body-small font-semibold text-primary-500 underline-offset-4 after:absolute after:inset-0 after:content-[''] hover:underline focus-visible:outline-none"
        >
          {content.linkLabel}
          <svg viewBox="0 0 16 16" aria-hidden="true" className="h-3.5 w-3.5 fill-none stroke-current transition-transform duration-quick group-hover:translate-x-0.5">
            <path d="M2 8h11M9 4l4 4-4 4" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </a>
      </div>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -inset-2 rounded-lg opacity-0 outline outline-2 outline-primary-500 group-has-[:focus-visible]:opacity-100"
      />
    </div>
  )
}

/**
 * A short look at Creative-Lab. In the footer (`chrome`), a small card. On the
 * home page, where it sat until migration 0051, the first few exhibits from the
 * Lab collection and the way into the rest. Craft, shown briefly; it doesn't set
 * the direction (docs/plan, Goal).
 *
 * Nothing here runs an exhibit. The posters are lazy and below the fold, a clip
 * waits for a pointer, and the Lab's own code loads only on an exhibit's page.
 */
export function LabTeaser({ blockId, chrome = false }: BlockComponentProps) {
  const block = useBlock<LabTeaserContent, LabTeaserSettings>('lab_teaser', blockId)
  const rows = useCollection<LabRow>('lab')
  const cards = useRef<HTMLUListElement>(null)
  useReveal(cards, ':scope > li')
  if (!block) return null
  const { content, settings } = block
  if (chrome) return <LabFooterCard content={content} href={settings.linkHref} />
  const shown = rows.filter(({ data }) => data.poster).slice(0, settings.count)
  // A heading and a link over no exhibits reads as a broken section.
  if (shown.length === 0) return null
  const plate =
    settings.plate && content.plateCaption
      ? { src: settings.plate, caption: content.plateCaption, focus: focusBeside(settings, 'plate') }
      : null

  return (
    <section className="relative px-gutter-x py-20 md:py-28">
      <div className="w-full max-w-content mx-auto">
        <div className="lab-heading">
          <LabSpecimen plate={plate} />
          <div className="relative max-w-3xl">
            {content.sectionLabel && <p className="label-mono">{content.sectionLabel}</p>}
            <h2 className="font-display text-heading-large font-black text-tertiary-ink mt-3 text-balance">{content.title}</h2>
            {content.description && (
              <p className="mt-4 text-body-regular text-tertiary-ink/70 max-w-[34.8em] leading-relaxed">{content.description}</p>
            )}
          </div>
        </div>

        <ul ref={cards} className="mt-10 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map(({ id, data }) => (
            <LabCard key={id} row={data} />
          ))}
        </ul>

        <a href={settings.linkHref} className={`inline-block mt-10 ${LINK}`}>
          {content.linkLabel}
        </a>
      </div>
    </section>
  )
}
