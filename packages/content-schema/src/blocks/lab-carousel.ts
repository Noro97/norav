import { z } from 'zod'
import { defineBlock } from '../define-block'
import { linkField, linkTarget } from './shared'

/**
 * The Lab on the home page: a title, a line and a button over a belt of cards that moves by
 * itself, one card for every exhibit in the `lab` collection. It took the place of the line to
 * the four demos (owner, 2026-12-20). The exhibits are edited in the collection.
 */
const content = z.object({
  title: z.string().min(1).max(120),
  description: z.string().max(400),
  linkLabel: z.string().min(1).max(60),
})

const settings = z.object({ linkHref: linkTarget })

export const labCarouselBlock = defineBlock({
  type: 'lab_carousel',
  label: 'Lab carousel',
  tier: 1,
  singleton: true,
  description: 'Every Lab exhibit as a card on a belt that moves by itself, under a title and a button. The exhibits are edited in the Lab collection.',
  content,
  settings,
  defaults: {
    content: { title: 'Experiments', description: '', linkLabel: 'Open the Lab' },
    settings: { linkHref: '/lab/' },
  },
  form: [
    { field: 'title', control: 'text', label: 'Title' },
    { field: 'description', control: 'textarea', label: 'Line under the title' },
    { field: 'linkLabel', control: 'text', label: 'Button' },
    { ...linkField('linkHref', 'Its link', 'The Lab’s index, at /lab/.'), source: 'settings' },
    {
      field: 'entries',
      control: 'collection',
      label: 'Exhibits',
      collection: 'lab',
      localized: false,
      help: 'Edited in the Lab collection, and shown in its order. One without a poster is left out.',
    },
  ],
})

export type LabCarouselContent = z.infer<typeof content>
export type LabCarouselSettings = z.infer<typeof settings>
