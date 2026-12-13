import { z } from 'zod'
import { defineBlock } from '../define-block'
import { BLOCK_HEAD_FIELDS, blockHead } from './shared'

/**
 * Two columns of yes and no over the same rows (the kit's `kit_compare_table`, deleted in
 * 2bbd12c, back in S33): two systems side by side, or before and after. A real table, so a
 * screen reader reads each answer with its row and column.
 */
const content = blockHead.extend({
  columnA: z.string().min(1).max(40),
  columnB: z.string().min(1).max(40),
  /** What a screen reader hears for a mark and for a dash. */
  yes: z.string().min(1).max(20),
  no: z.string().min(1).max(20),
  rows: z
    .array(z.object({ label: z.string().min(1).max(120), a: z.boolean(), b: z.boolean() }))
    .min(1)
    .max(16),
})

const settings = z.object({})

export const compareTableBlock = defineBlock({
  type: 'compare_table',
  label: 'Comparison table',
  tier: 1,
  singleton: false,
  description: 'Rows answered yes or no in two columns.',
  content,
  settings,
  defaults: {
    content: {
      title: 'Side by side.',
      intro: '',
      columnA: 'One',
      columnB: 'The other',
      yes: 'Yes',
      no: 'No',
      rows: [{ label: 'Something both do', a: true, b: true }],
    },
    settings: {},
  },
  form: [
    ...BLOCK_HEAD_FIELDS,
    { field: 'columnA', control: 'text', label: 'First column' },
    { field: 'columnB', control: 'text', label: 'Second column' },
    { field: 'yes', control: 'text', label: 'Word for a mark', help: 'Read aloud for a mark; not shown.' },
    { field: 'no', control: 'text', label: 'Word for a dash', help: 'Read aloud for a dash; not shown.' },
    {
      field: 'rows',
      control: 'repeater',
      label: 'Rows',
      itemLabel: 'label',
      min: 1,
      max: 16,
      fields: [
        { field: 'label', control: 'text', label: 'Row' },
        { field: 'a', control: 'boolean', label: 'Yes in the first column', localized: false },
        { field: 'b', control: 'boolean', label: 'Yes in the second column', localized: false },
      ],
    },
  ],
})

export type CompareTableContent = z.infer<typeof content>
export type CompareTableSettings = z.infer<typeof settings>
