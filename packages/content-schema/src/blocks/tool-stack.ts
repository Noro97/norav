import { z } from 'zod'
import { defineBlock } from '../define-block'
import { BLOCK_HEAD_FIELDS, blockHead } from './shared'

/**
 * Tools as tiles, each with a large mark, its name and what it did (the kit's `kit_tool_stack`,
 * deleted in 2bbd12c, back in S33). `stack` lists every skill from the profile; this shows a few
 * with the work they carried.
 */
const content = blockHead.extend({
  tools: z
    .array(
      z.object({
        mark: z.string().min(1).max(3),
        name: z.string().min(1).max(40),
        note: z.string().max(80),
      }),
    )
    .min(1)
    .max(16),
})

const settings = z.object({})

export const toolStackBlock = defineBlock({
  type: 'tool_stack',
  label: 'Tool stack',
  tier: 1,
  singleton: false,
  description: 'Tool tiles with a two-letter mark, the name and what it did.',
  content,
  settings,
  defaults: {
    content: {
      title: 'Built with.',
      intro: '',
      tools: [{ mark: 'Ts', name: 'TypeScript', note: '' }],
    },
    settings: {},
  },
  form: [
    ...BLOCK_HEAD_FIELDS,
    {
      field: 'tools',
      control: 'repeater',
      label: 'Tools',
      itemLabel: 'name',
      min: 1,
      max: 16,
      fields: [
        { field: 'mark', control: 'text', label: 'Mark', localized: false, help: 'One to three letters.' },
        { field: 'name', control: 'text', label: 'Name', localized: false },
        { field: 'note', control: 'text', label: 'What it did' },
      ],
    },
  ],
})

export type ToolStackContent = z.infer<typeof content>
export type ToolStackSettings = z.infer<typeof settings>
