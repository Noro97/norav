import { z } from 'zod'
import { defineBlock } from '../define-block'

const content = z.object({
  availability: z.string().max(60),
  /** No longer drawn or edited: comp B's contact has no eyebrow (S29). Kept so saved content stays valid. */
  label: z.string().max(60),
  title: z.string().min(1).max(160),
  body: z.string().max(400),
  emailLabel: z.string().min(1).max(40),
  /**
   * A link to the CV beside the email. Optional with no default: the strip of
   * fields added in S5 changes nothing a publish writes for a block without them.
   */
  cvLabel: z.string().max(40).optional(),
  /**
   * The line under the body with the time where the owner is, from the profile's
   * time zone (S20). No label, no line. `{gap}` in the three comparisons becomes
   * the difference, as "3 hours". Optional with no default, as `cvLabel` is.
   */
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
  description: 'The ask: availability, a title, the email, the CV and the social links. Opens /contact, where its title is the H1.',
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
  unedited: { label: 'Retired in S29: comp B draws no eyebrow. Kept so saved content stays valid.' },
  form: [
    { field: 'availability', control: 'text', label: 'Availability badge' },
    { field: 'title', control: 'text', label: 'Title' },
    { field: 'body', control: 'textarea', label: 'Body' },
    { field: 'emailLabel', control: 'text', label: 'Button label' },
    { field: 'cvLabel', control: 'text', label: 'CV link text', help: 'Leave empty for no CV link.' },
    {
      field: 'timeLabel',
      control: 'text',
      label: 'Time line label',
      help: "Shown before your time, from the profile's time zone. Leave empty for no time line.",
    },
    { field: 'timeAhead', control: 'text', label: 'When you are ahead', help: '{gap} becomes the difference, as "3 hours".' },
    { field: 'timeBehind', control: 'text', label: 'When you are behind', help: '{gap} becomes the difference.' },
    { field: 'timeSame', control: 'text', label: 'When the clocks match' },
    {
      field: 'socials',
      control: 'repeater',
      label: 'Social links',
      itemLabel: 'label',
      max: 6,
      fields: [
        {
          field: 'icon',
          control: 'select',
          label: 'Icon',
          localized: false,
          options: [
            { value: 'github', label: 'GitHub' },
            { value: 'linkedin', label: 'LinkedIn' },
            { value: 'telegram', label: 'Telegram' },
            { value: 'email', label: 'Email' },
            { value: 'website', label: 'Website' },
          ],
        },
        { field: 'label', control: 'text', label: 'Label' },
        { field: 'href', control: 'text', label: 'URL', localized: false },
      ],
    },
    { field: 'email', control: 'text', label: 'Email address', source: 'settings' },
    { field: 'cvHref', control: 'text', label: 'CV link', source: 'settings' },
    { field: 'showAvailability', control: 'boolean', label: 'Show availability badge', source: 'settings' },
  ],
})

export type ContactCtaContent = z.infer<typeof content>
export type ContactCtaSettings = z.infer<typeof settings>
