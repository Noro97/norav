import { z } from 'zod'
import { defineBlock } from '../define-block'

/**
 * A ribbon of tool names in the display face, waving across the page with the names moving along
 * it. Under reduced motion the names are a plain list. The label names it for a screen reader,
 * which reads the list once.
 */
const content = z.object({
  label: z.string().min(1).max(80),
  /** Product names: the same in every language. */
  items: z.array(z.object({ name: z.string().min(1).max(40) })).min(3).max(40),
})

const settings = z.object({})

export const techMarqueeBlock = defineBlock({
  type: 'tech_marquee',
  label: 'Tech marquee',
  tier: 1,
  singleton: false,
  description: 'A waving ribbon with tool names moving along it. A plain list under reduced motion.',
  content,
  settings,
  defaults: {
    content: {
      label: 'Tools I work with',
      items: [{ name: 'TypeScript' }, { name: 'React' }, { name: 'Next.js' }, { name: 'Node.js' }, { name: 'PostgreSQL' }],
    },
    settings: {},
  },
  form: [
    { field: 'label', control: 'text', label: 'Name for screen readers' },
    {
      field: 'items',
      control: 'repeater',
      label: 'Tools',
      itemLabel: 'name',
      min: 3,
      max: 40,
      help: 'Product names, shown in every language as written.',
      fields: [{ field: 'name', control: 'text', label: 'Name', localized: false }],
    },
  ],
})

export type TechMarqueeContent = z.infer<typeof content>
export type TechMarqueeSettings = z.infer<typeof settings>
