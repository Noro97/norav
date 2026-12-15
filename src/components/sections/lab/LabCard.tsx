import { focusBeside, focusStyle } from '@/content/focus'
import { useHoverClip } from '@/hooks/useHoverClip'
import type { LabContent, LabData } from '@norav/content-schema'

export type LabRow = LabData & LabContent

/**
 * One exhibit: its poster, its name and its line, the whole card one link to the
 * exhibit's page. A clip, if it has one, is not on the page until someone points
 * at the card or tabs to it, and it stops when they leave (`useHoverClip`).
 */
export function LabCard({ row, heading: Heading = 'h3' }: { row: LabRow; heading?: 'h3' | 'h4' }) {
  const clip = useHoverClip(row.clip)
  // The clip crossfades over the poster, so it keeps the poster's crop rather than jumping on a hover.
  const position = focusStyle(focusBeside(row, 'poster'))

  return (
    <li className="group relative" {...clip.triggers}>
      <div className="relative aspect-[16/10] overflow-hidden rounded-2xl border border-tertiary-ink/[0.08] bg-tertiary-card">
        {/* The title names the link, so the picture adds nothing for a screen reader. */}
        <img
          src={row.poster}
          alt=""
          width={960}
          height={600}
          loading="lazy"
          decoding="async"
          style={position}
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
            style={position}
            className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-quick ${clip.showing ? 'opacity-100' : 'opacity-0'}`}
          />
        )}
      </div>
      <Heading className="mt-5 text-body-large font-semibold text-tertiary-ink break-words">
        {/* A plain link, which useRouterLinks turns into a route when this site has the page. */}
        <a href={row.href} className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none">
          {row.title}
        </a>
      </Heading>
      <p className="mt-2 text-body-small text-tertiary-ink/70 leading-relaxed break-words">{row.line}</p>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -inset-2 rounded-2xl opacity-0 outline outline-2 outline-primary-400 group-has-[:focus-visible]:opacity-100"
      />
    </li>
  )
}
