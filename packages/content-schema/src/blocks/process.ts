import { z } from 'zod'
import { defineBlock } from '../define-block'
import { BLOCK_HEAD_FIELDS, blockHead } from './shared'

/**
 * Numbered steps on one track (the kit's `kit_process`, deleted in 2bbd12c, back in S33). The
 * numbers come from the order, so moving a step renumbers it.
 */
const content = blockHead.extend({
  steps: z
    .array(z.object({ title: z.string().min(1).max(60), body: z.string().max(300) }))
    .min(2)
    .max(8),
})

const settings = z.object({})

export const processBlock = defineBlock({
  type: 'process',
  label: 'Process',
  tier: 1,
  singleton: false,
  description: 'Numbered steps on a track: across from 1024 px, down on a phone.',
  content,
  settings,
  defaults: {
    content: {
      title: 'How it runs.',
      intro: '',
      steps: [
        { title: 'First step', body: '' },
        { title: 'Second step', body: '' },
      ],
    },
    settings: {},
  },
  form: [
    ...BLOCK_HEAD_FIELDS,
    {
      field: 'steps',
      control: 'repeater',
      label: 'Steps',
      itemLabel: 'title',
      min: 2,
      max: 8,
      fields: [
        { field: 'title', control: 'text', label: 'Title' },
        { field: 'body', control: 'textarea', label: 'Line' },
      ],
    },
  ],
})

export type ProcessContent = z.infer<typeof content>
export type ProcessSettings = z.infer<typeof settings>
