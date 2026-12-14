import { RAISED } from '@/components/layout/section'
import { BUTTON, BUTTON_OUTLINE, BUTTON_PRIMARY } from '@/components/ui/button'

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
 * the contact is. On coral the words and the buttons take the ground's colour, so coral stays
 * the colour of the action and nothing on it glows.
 */
export const TONES: Record<'ground' | 'raised' | 'coral', Tone> = {
  ground: {
    panel: '',
    ink: 'text-tertiary-ink',
    muted: 'text-tertiary-muted',
    primary: BUTTON_PRIMARY,
    outline: BUTTON_OUTLINE,
    surface: RAISED,
  },
  raised: {
    panel: `px-card-padding py-12 md:py-16 ${RAISED}`,
    ink: 'text-tertiary-ink',
    muted: 'text-tertiary-muted',
    primary: BUTTON_PRIMARY,
    outline: BUTTON_OUTLINE,
    surface: 'rounded-lg border border-tertiary-ink/10',
  },
  coral: {
    panel:
      'contact-field rounded-xl bg-primary-500 px-card-padding py-12 text-primary-fg shadow-[0_28px_70px_-28px_rgb(0_0_0/0.75)] md:py-16',
    ink: 'text-primary-fg',
    muted: 'text-primary-fg/80',
    primary: `${BUTTON} border-transparent bg-primary-fg text-primary-500 hover:bg-tertiary-raised`,
    outline: `${BUTTON} border-primary-fg hover:bg-primary-fg/10`,
    surface: 'rounded-lg border border-primary-fg/25',
  },
}
