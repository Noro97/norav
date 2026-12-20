import { z } from 'zod'
import { defineBlock } from '../define-block'

const content = z.object({
  availability: z.string().max(60),
  /** No longer drawn or edited: comp B's contact has no eyebrow (S29). Kept so saved content stays valid. */
  label: z.string().max(60),
  title: z.string().min(1).max(160),
  body: z.string().max(400),
  /** No longer drawn or edited: the address itself is the link (owner, 2026-12-20). Kept so saved content stays valid. */
  emailLabel: z.string().min(1).max(40),
  /**
   * A link to the CV beside the email. Optional with no default: the strip of
   * fields added in S5 changes nothing a publish writes for a block without them.
   */
  cvLabel: z.string().max(40).optional(),
  /** The clock under the body (S20), no longer drawn or edited (owner, 2026-12-20). Kept so saved content stays valid. */
  timeLabel: z.string().max(60).optional(),
  timeAhead: z.string().max(80).optional(),
  timeBehind: z.string().max(80).optional(),
  timeSame: z.string().max(80).optional(),
  socials: z
    .array(
      z.object({
        icon: z.enum(['github', 'linkedin', 'telegram', 'email', 'website']),
        label: z.string().min(1),
        href: z.string().min(1),
      }),
    )
    .max(6),
})

const settings = z.object({
  email: z.string().min(1),
  showAvailability: z.boolean(),
  cvHref: z.string().max(300).optional(),
})

export const contactCtaBlock = defineBlock({
  type: 'contact_cta',
  label: 'Contact',
  tier: 1,
  singleton: true,
  description: 'The ask: availability, a title, the address, the CV and the profiles as icons. Opens /contact, where its title is the H1.',
  content,
  settings,
  defaults: {
    content: {
      availability: 'Available for new work',
      label: 'Get in touch',
      title: "Let's build something that ships.",
      body: '',
      emailLabel: 'Email me',
      socials: [],
    },
    settings: {
      email: 'noroavetisyan@gmail.com',
      showAvailability: true,
    },
  },
  unedited: {
    label: 'Retired in S29: comp B draws no eyebrow. Kept so saved content stays valid.',
    emailLabel: 'Retired on 2026-12-20: the address itself is the link. Kept so saved content stays valid.',
    timeLabel: 'Retired on 2026-12-20 with the clock. Kept so saved content stays valid.',
    timeAhead: 'Retired on 2026-12-20 with the clock. Kept so saved content stays valid.',
    timeBehind: 'Retired on 2026-12-20 with the clock. Kept so saved content stays valid.',
    timeSame: 'Retired on 2026-12-20 with the clock. Kept so saved content stays valid.',
    socials: 'Read from Settings → Profile since 2026-12-16, one place for the contact links on every page. Kept so saved content stays valid.',
    email: 'Read from Settings → Profile since 2026-12-16. Kept so saved settings stay valid.',
  },
  form: [
    { field: 'availability', control: 'text', label: 'Availability badge' },
    { field: 'title', control: 'text', label: 'Title' },
    { field: 'body', control: 'textarea', label: 'Body' },
    { field: 'cvLabel', control: 'text', label: 'CV link text', help: 'Leave empty for no CV link.' },
    { field: 'cvHref', control: 'text', label: 'CV link', source: 'settings' },
    { field: 'showAvailability', control: 'boolean', label: 'Show availability badge', source: 'settings' },
  ],
})

export type ContactCtaContent = z.infer<typeof content>
export type ContactCtaSettings = z.infer<typeof settings>
