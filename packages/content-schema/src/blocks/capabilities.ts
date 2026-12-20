import { z } from 'zod'
import { defineBlock } from '../define-block'
import { BLOCK_HEAD_FIELDS, blockHead } from './shared'

/** The icons a card can name. The site has drawings for layers, database, gauge and users; any other name draws none. */
export const CAPABILITY_ICONS = ['layers', 'server', 'database', 'gauge', 'users', 'workflow', 'shield', 'bot'] as const

/**
 * What I do, as cards (deleted in 2bbd12c, back in S33). Each card names one
 * kind of work, says it in a line, and lists where it was done, so a claim carries its proof.
 */
const content = blockHead.extend({
  cards: z
    .array(
      z.object({
        icon: z.enum(CAPABILITY_ICONS),
        title: z.string().min(1).max(60),
        body: z.string().min(1).max(300),
        /** Where it was done, as one line of data. */
        proof: z.string().max(120),
      }),
    )
    .min(1)
    .max(8),
})

const settings = z.object({})

export const capabilitiesBlock = defineBlock({
  type: 'capabilities',
  label: 'Capabilities',
  tier: 1,
  singleton: false,
  description: 'Cards with a drawn icon: a kind of work, a line about it, and where it was done.',
  content,
  settings,
  defaults: {
    content: {
      title: 'What I do.',
      intro: '',
      cards: [{ icon: 'layers', title: 'Design systems', body: 'What this covers.', proof: '' }],
    },
    settings: {},
  },
  form: [
    ...BLOCK_HEAD_FIELDS,
    {
      field: 'cards',
      control: 'repeater',
      label: 'Cards',
      itemLabel: 'title',
      min: 1,
      max: 8,
      fields: [
        {
          field: 'icon',
          control: 'select',
          label: 'Icon',
          localized: false,
          help: 'layers, database, gauge and users have a picture. Any other shows the card without one.',
          options: CAPABILITY_ICONS.map((value) => ({ value, label: value })),
        },
        { field: 'title', control: 'text', label: 'Title' },
        { field: 'body', control: 'textarea', label: 'Line' },
        { field: 'proof', control: 'text', label: 'Where it was done' },
      ],
    },
  ],
})

export type CapabilitiesContent = z.infer<typeof content>
export type CapabilitiesSettings = z.infer<typeof settings>
