/**
 * Every button is liquid metal (owner, 2026-12-20), after johuniq's Liquid Metal Button on
 * 21st.dev: a pill with a rim of chrome round a dark face or a coral one. `.metal` in
 * src/index.css draws it and says when the metal runs. 50 px tall: 17 px of padding round a
 * 16 px line in the `type-button` role.
 */
const BUTTON = 'metal press inline-flex items-center px-[25px] py-[17px] type-button'

/** The action on the page's ground: coral, with the ground's colour for words. */
export const BUTTON_PRIMARY = `${BUTTON} metal-accent text-primary-fg`

/** The second way forward beside it, and on a coral field the first: a dark face, with words in the ink. */
export const BUTTON_DARK = `${BUTTON} text-tertiary-ink`

/** A small one beside words: the terminal's, the address's copy. */
export const BUTTON_SMALL = 'metal press [--rim:1.5px] inline-flex items-center px-4 py-2 text-body-small text-tertiary-ink'

/**
 * A 48 px circle for an icon: the lightbox's controls, the carousel's arrows, a profile.
 * An arrow at the end is `aria-disabled` rather than disabled, so it keeps the focus a press gave it.
 */
export const ICON_BUTTON =
  'metal press inline-flex h-12 w-12 items-center justify-center text-tertiary-ink aria-disabled:opacity-40'
