/**
 * Comp B's section heading (D5): the display face at the section size's own 700, at most 16
 * characters to a line, with the gap under it. No eyebrow above it: the heading says what the
 * section is.
 */
export const SECTION_HEADING = 'mb-stack max-w-[6.37em] font-display text-heading-large text-balance text-tertiary-ink'

/** The line under a section heading, drawn up to it: comp B's lede measure, in the quieter ink. */
export const SECTION_INTRO = '-mt-4 mb-stack max-w-[26.68em] text-body-regular text-pretty text-tertiary-muted'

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
