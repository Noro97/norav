import { useRef } from 'react'
import { useBlock, useCollection } from '@/content/ContentProvider'
import { useHoverClip } from '@/hooks/useHoverClip'
import { useReveal } from '@/hooks/useReveal'
import type { BlockComponentProps } from '@/content/blocks'
import type { LabContent, LabData, LabTeaserContent, LabTeaserSettings } from '@norav/content-schema'
import { LabSpecimen } from './lab-specimen/LabSpecimen'

type LabRow = LabData & LabContent

const LINK = 'text-body-small font-semibold text-primary-400 underline-offset-4 hover:underline'

/**
 * One exhibit: its poster, its name and its line, the whole card one plain link
 * into the Lab. A clip, if it has one, is not on the page until someone points
 * at the card or tabs to it, and it stops when they leave (`useHoverClip`).
 */
function LabCard({ row }: { row: LabRow }) {
  const clip = useHoverClip(row.clip)

  return (
    <li className="group relative" {...clip.triggers}>
      <div className="relative aspect-[16/10] overflow-hidden rounded-2xl border border-tertiary-ink/[0.08] bg-tertiary-shade">
        {/* The title names the link, so the picture adds nothing for a screen reader. */}
        <img
          src={row.poster}
          alt=""
          width={960}
          height={600}
          loading="lazy"
          decoding="async"
          className="absolute inset-0 h-full w-full object-cover"
        />
        {clip.mounted && (
          <video
            {...clip.video}
            src={row.clip}
            aria-hidden="true"
            tabIndex={-1}
            muted
            loop
            playsInline
            preload="auto"
            className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-quick ${clip.showing ? 'opacity-100' : 'opacity-0'}`}
          />
        )}
      </div>
      <h3 className="mt-5 text-body-large font-semibold text-tertiary-ink break-words">
        {/* A plain link: the Lab is another app, and a router link would land on this one's 404. */}
        <a href={row.href} className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none">
          {row.title}
        </a>
      </h3>
      <p className="mt-2 text-body-small text-tertiary-ink/70 leading-relaxed break-words">{row.line}</p>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -inset-2 rounded-2xl opacity-0 outline outline-2 outline-primary-400 group-has-[:focus-visible]:opacity-100"
      />
    </li>
  )
}

/**
 * A short look at Creative-Lab, low on the home page: the first few exhibits
 * from the Lab collection and the way into the rest. Craft, shown briefly; it
 * doesn't set the direction (docs/plan, Goal).
 *
 * Nothing here runs an exhibit. The posters are lazy and below the fold, a clip
 * waits for a pointer, and the Lab's own code loads only in the Lab.
 */
export function LabTeaser({ blockId }: BlockComponentProps) {
  const block = useBlock<LabTeaserContent, LabTeaserSettings>('lab_teaser', blockId)
  const rows = useCollection<LabRow>('lab')
  const cards = useRef<HTMLUListElement>(null)
  useReveal(cards, ':scope > li')
  if (!block) return null
  const { content, settings } = block
  const shown = rows.filter(({ data }) => data.poster).slice(0, settings.count)
  // A heading and a link over no exhibits reads as a broken section.
  if (shown.length === 0) return null
  const plate = settings.plate && content.plateCaption ? { src: settings.plate, caption: content.plateCaption } : null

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
