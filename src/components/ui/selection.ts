/**
 * What the reader picked, as opposed to where the reader is or what they can do.
 *
 * D5 gives coral to actions (a button, the focus ring, the nav item for the page
 * on screen) and green to the open-to-work dot and a live state. A choice inside
 * a control is neither, so it is drawn in the ink: a bright edge and words at
 * full strength on a faint tint, against the unchosen options' faint edge and
 * quieter words. Until S31 it took the green, which left whole widgets in the
 * colour that means "live".
 *
 * Name the role, never `cyan-*` or `white`: the stylesheet resets Tailwind's
 * palette, and those compile to nothing. The unchosen text sits at ink/55, 5.4:1
 * on the card. Both keep the control's 1 px border, so a chip is the same width
 * either way.
 *
 * Written as whole class names rather than assembled from parts: Tailwind scans
 * source text, and a name built at runtime is a name it never sees.
 *
 * Colour is only what a sighted reader sees. A button wearing either class also
 * sets `aria-pressed`, and its group is a `role="group"` named by its label, so
 * a screen reader hears which option is chosen and what it is a choice of.
 */
export const CHOSEN = 'border-tertiary-ink bg-tertiary-ink/[0.08] text-tertiary-ink'

export const UNCHOSEN =
  'border-tertiary-ink/15 text-tertiary-ink/55 hover:border-tertiary-ink/30 hover:text-tertiary-ink/80'
