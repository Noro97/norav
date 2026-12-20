import { RAISED } from '@/components/layout/section'
import { BUTTON_DARK, BUTTON_PRIMARY } from '@/components/ui/button'

/** How a Composer section's parts are painted on the ground they sit on. */
export interface Tone {
  /** The section's own surface, around every part. Empty on the page's ground. */
  panel: string
  ink: string
  muted: string
  primary: string
  outline: string
  /** A card, a stat or a quote standing off the section's surface. */
  surface: string
}

/**
 * Three grounds (D5): the page's, comp B's raised colour, and coral, the field for one ask, as
 * the contact is. On coral the words take the ground's colour and the two buttons change places:
 * the dark one leads there, since a coral one is the field's own colour.
 */
export const TONES: Record<'ground' | 'raised' | 'coral', Tone> = {
  ground: {
    panel: '',
    ink: 'text-tertiary-ink',
    muted: 'text-tertiary-muted',
    primary: BUTTON_PRIMARY,
    outline: BUTTON_DARK,
    surface: RAISED,
  },
  raised: {
    panel: `px-card-padding py-12 md:py-16 ${RAISED}`,
    ink: 'text-tertiary-ink',
    muted: 'text-tertiary-muted',
    primary: BUTTON_PRIMARY,
    outline: BUTTON_DARK,
    surface: 'glass rounded-lg',
  },
  coral: {
    panel:
      'glass contact-field rounded-xl px-card-padding py-12 text-primary-fg md:py-16',
    ink: 'text-primary-fg',
    muted: 'text-primary-fg/80',
    primary: BUTTON_DARK,
    outline: BUTTON_PRIMARY,
    surface: 'rounded-lg border border-primary-fg/25',
  },
}
