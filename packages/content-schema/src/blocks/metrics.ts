import { z } from 'zod'
import { defineBlock } from '../define-block'
import { BLOCK_HEAD_FIELDS, blockHead } from './shared'

/**
 * Numbers anywhere, as many times as a page needs them (deleted in 67e6205, back in S33).
 * `impact_strip` is the home page's four claims as sentences; this is a grid of large figures,
 * each with what it counts and where it comes from. A value is text, so "4.1s → 1.3s" or "40+"
 * reads as approved, and it is final from the first frame: no count from zero.
 */
const content = blockHead.extend({
  items: z
    .array(
      z.object({
        value: z.string().min(1).max(16),
        label: z.string().min(1).max(120),
        /** Where the number comes from: a role, a product, a date. */
        source: z.string().max(80),
      }),
    )
    .min(1)
    .max(8),
})

const settings = z.object({})

export const metricsBlock = defineBlock({
  type: 'metrics',
  label: 'Metrics',
  tier: 1,
  singleton: false,
  description: 'Large numbers with what each counts and its source. Repeatable.',
  content,
  settings,
  defaults: {
    content: {
      title: 'In numbers.',
      intro: '',
      items: [{ value: '8+', label: 'years of JavaScript and TypeScript', source: 'Since August 2018' }],
    },
    settings: {},
  },
  form: [
    ...BLOCK_HEAD_FIELDS,
    {
      field: 'items',
      control: 'repeater',
      label: 'Numbers',
      itemLabel: 'label',
      min: 1,
      max: 8,
      fields: [
        { field: 'value', control: 'text', label: 'Number', help: 'As it should read: 40+, 4.1s → 1.3s, 62%.' },
        { field: 'label', control: 'text', label: 'What it counts' },
        { field: 'source', control: 'text', label: 'Source' },
      ],
    },
  ],
})

export type MetricsContent = z.infer<typeof content>
export type MetricsSettings = z.infer<typeof settings>
