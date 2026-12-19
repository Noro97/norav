/**
 * Comp B's section heading (D5): the display face at the section size's own 700, with the gap
 * under it. No eyebrow above it: the heading says what the section is. No measure either: a
 * heading breaks only where its column ends (owner, 2026-12-19).
 */
export const SECTION_HEADING = 'mb-stack font-display text-heading-large text-pretty text-tertiary-ink'

/**
 * A page's own title, when its first section holds the H1: one size up from a section heading.
 */
export const PAGE_TITLE = 'mb-stack font-display text-heading-xlarge text-pretty text-tertiary-ink'

/** The line under a section heading, drawn up to it, in the quieter ink: a sentence or two, so it takes the full width. */
export const SECTION_INTRO = '-mt-4 mb-stack text-body-regular text-pretty text-tertiary-muted'

/** A run of the page's prose in the quieter ink, at the one measure of running text. */
export const PROSE = 'max-w-[39.44em] text-body-regular text-pretty text-tertiary-muted'

/** The tools a piece of work was built with, as one line of data, as the work cards show them. */
export const STACK_LINE = 'font-mono text-caption text-tertiary-muted'

/**
 * How a job or a project is arranged and how much of the week it takes, a line of its own.
 * In the ink rather than the quieter colour: overlapping dates read as honest only with it.
 */
export const FORMAT_LINE = 'text-body-small font-semibold text-pretty break-words text-tertiary-ink'

/**
 * A number as comp A's claim, in comp B's display face (D5): the value, then what it counts,
 * as one line rather than a row of large figures. The term comes first in the markup, as a
 * description list needs, and the row puts the value first on screen.
 */
export const CLAIMS = 'grid gap-3 font-display text-heading-small text-tertiary-ink'
export const CLAIM = 'flex flex-row-reverse items-baseline justify-end gap-x-3'
export const CLAIM_VALUE = 'shrink-0 font-black tabular-nums'

/**
 * A kit block's title, which the CMS keeps in three parts (lead, accent, tail), as one line:
 * comp B draws no accent, so the parts join with a space and the tail's stop closes up.
 */
export function joinedTitle(...parts: (string | undefined)[]): string {
  return parts
    .filter(Boolean)
    .join(' ')
    .replace(/ ([.,;:!?])/g, '$1')
}

/** A title whose hyphenated words stay whole when it wraps: "fullstack-engineer" goes to the next line as one. */
export const unbroken = (title: string): string => title.replace(/(\p{L})-(?=\p{L})/gu, '$1-\u2060')

/** A section's space: under it always, and above it too when it opens the page, clear of the nav. */
export function sectionSpace(first = false): string {
  return first ? 'pt-36 pb-section-y md:pt-44' : 'pb-section-y'
}

/** A raised surface standing off the ground: comp B's raised colour and a long soft shadow (S33). */
/** The level of the headings inside a section: under its title, or standing in for it when it has none. */
export const itemHeading = (first: boolean | undefined, title: string): 'h2' | 'h3' => (title && !first ? 'h3' : 'h2')

export const RAISED = 'rounded-xl bg-tertiary-raised shadow-[0_28px_70px_-28px_rgb(0_0_0/0.75)]'
