import { NORAV_LOGO } from '@norav/content-schema'

const FILL = {
  ink: 'currentColor',
  // The site's accent, as the site draws it, so a new palette repaints it here too.
  accent: 'var(--color-primary-500)',
  // A notch in the V, cut in the colour behind the mark.
  cut: 'var(--brand-cut, var(--color-tertiary-card))',
} as const

/** The norav mark and the word CMS beside it. The site draws the same mark from the same definition. */
export function Brand({ className }: { className?: string }) {
  return (
    <span className={`flex items-center gap-2.5 ${className ?? ''}`} aria-label="norav CMS" role="img">
      <svg viewBox={NORAV_LOGO.viewBox} className="block h-[22px] w-auto" aria-hidden="true" focusable="false">
        {NORAV_LOGO.paths.map((path, index) => (
          <path key={index} d={path.d} fill={FILL[path.role]} />
        ))}
      </svg>
      <span
        aria-hidden="true"
        className="font-display text-body-large leading-none font-black tracking-[0.04em] text-tertiary-muted uppercase"
      >
        cms
      </span>
    </span>
  )
}
