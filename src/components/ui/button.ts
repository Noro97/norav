/** Comp B's 50 px button (D5): a 1 px border, 16 px of padding and a 16 px line in the `type-button` role. */
export const BUTTON = 'press inline-flex items-center rounded-md border px-6 py-4 type-button transition-colors duration-quick'

/** The action on the page's ground: coral, with the ground's colour for words, lighter under the pointer. */
export const BUTTON_PRIMARY = `${BUTTON} border-transparent bg-primary-500 text-primary-fg hover:bg-primary-400`

/** The second way forward beside it: an outline in the ink. */
export const BUTTON_OUTLINE = `${BUTTON} border-tertiary-ink/40 text-tertiary-ink hover:border-tertiary-ink hover:bg-tertiary-ink/[0.06]`

/**
 * A 48 px square for an icon in the outline's ink: the lightbox's controls and the carousel's arrows.
 * An arrow at the end is `aria-disabled` rather than disabled, so it keeps the focus a press gave it.
 */
export const ICON_BUTTON =
  'press inline-flex h-12 w-12 items-center justify-center rounded-md border border-tertiary-ink/40 text-tertiary-ink transition-colors duration-quick hover:border-tertiary-ink hover:bg-tertiary-ink/[0.06] aria-disabled:opacity-40'
