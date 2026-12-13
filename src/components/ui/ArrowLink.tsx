import type { ReactNode } from 'react'
import { SiteLink } from '@/components/navigation/SiteLink'

/** Comp B's arrow, which steps right when the link or card it sits in is pointed at. */
export function Arrow() {
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden="true"
      className="inline-block h-4 w-4 align-middle transition-transform duration-quick group-hover:translate-x-1"
    >
      <path d="M2 8h11M9 4l4 4-4 4" className="fill-none stroke-current" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/** The look of a link that leads somewhere: the action's colour in the button's words, padded to a 24 px target. */
export const ARROW_LINK = 'group py-1 type-button text-primary-500'

/**
 * A line that leads to the rest of something elsewhere, as comp B draws "Full experience" and the
 * home page's line to the demos: coral words and the arrow. Inline rather than a flex row, so a
 * line that wraps on a phone keeps the arrow after its last word instead of at the far edge.
 */
export function ArrowLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <SiteLink href={href} className={ARROW_LINK}>
      <span className="underline-offset-4 group-hover:underline">{children}</span>
      {' '}
      <Arrow />
    </SiteLink>
  )
}
