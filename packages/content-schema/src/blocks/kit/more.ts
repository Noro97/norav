import { z } from 'zod'
import {
  defineKitBlock,
  kitGlyphHead,
  KIT_HEAD_UNEDITED,
  KIT_TITLE_FIELDS,
} from './shared'

/** What's left of the `more-sections` folder of the imported kit, as editable blocks. */

const writingContent = kitGlyphHead.extend({
  readLabel: z.string().max(40),
  posts: z
    .array(
      z.object({
        date: z.string().max(20),
        reads: z.string().max(12),
        title: z.string().min(1).max(120),
        excerpt: z.string().max(300),
        href: z.string().max(300),
      }),
    )
    .min(1)
    .max(9),
})

export const kitWritingBlock = defineKitBlock({
  type: 'kit_writing',
  label: 'Writing',
  description: 'The newest published posts as cards. The posts themselves are written in Posts.',
  content: writingContent,
  defaults: {
    headGlyph: '✎',
    headLabel: 'Field notes — recent writing',
    title: 'Three pieces',
    titleAccent: 'worth your time',
    titleTail: '.',
    readLabel: 'Read essay',
    posts: [
      {
        date: 'Apr 2026',
        reads: '8 min',
        title: 'Why I stopped charging hourly',
        excerpt:
          "After eight years of design contracts, the hourly model finally broke. Here's what replaced it.",
        href: '',
      },
      {
        date: 'Feb 2026',
        reads: '12 min',
        title: 'Motion grammar for product teams',
        excerpt:
          'A short manual for designers and engineers who want their interfaces to feel intentional in motion.',
        href: '',
      },
      {
        date: 'Dec 2025',
        reads: '5 min',
        title: 'The brief that wrote itself',
        excerpt: 'Anatomy of a Slack message that turned into a six-month engagement and a Webby.',
        href: '',
      },
    ],
  },
  unedited: {
    headGlyph: KIT_HEAD_UNEDITED,
    headLabel: KIT_HEAD_UNEDITED,
    posts: 'The cards are the newest published posts, from Posts. Kept so saved content stays valid.',
  },
  form: [...KIT_TITLE_FIELDS, { field: 'readLabel', control: 'text', label: 'Link text on each card' }],
})

export type KitWritingContent = z.infer<typeof writingContent>
