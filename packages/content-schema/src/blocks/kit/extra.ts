import { z } from 'zod'
import {
  defineKitBlock,
  kitHead,
  KIT_HEAD_UNEDITED,
  KIT_TITLE_FIELDS,
} from './shared'

/**
 * What's left of the `extra-sections` folder of the imported kit, as editable blocks.
 *
 * Each schema is the shape of the copy that section arrived with — no more, no
 * less. The defaults are that copy, so creating a block gives an editor a
 * working section to rewrite rather than an empty form to fill in.
 */

const faqContent = kitHead.extend({
  items: z
    .array(z.object({ q: z.string().min(1).max(160), a: z.string().max(600) }))
    .min(1)
    .max(12),
})

export const kitFaqBlock = defineKitBlock({
  type: 'kit_faq',
  label: 'FAQ',
  description: 'Questions and their answers, all open, two across on a computer.',
  content: faqContent,
  defaults: {
    headNumber: '07',
    headLabel: 'Common questions',
    title: "Everything you'd ask",
    titleAccent: 'on the call',
    titleTail: '.',
    items: [
      {
        q: 'Do you work with early-stage startups?',
        a: 'Yes — about half my engagements are pre-Series A. I take a small number of these per year at reduced rates if the work is interesting and the team is real.',
      },
      {
        q: 'Can you embed with our existing design team?',
        a: "That's most of what I do. I plug in as an IC or fractional lead, run crit, and unblock specific surfaces. I work in your Figma, your Slack, your rituals.",
      },
      {
        q: 'What if we need engineering too?',
        a: 'I work alongside two trusted dev shops and a handful of independent engineers. Happy to introduce or co-quote when it makes sense.',
      },
      {
        q: 'How do you handle NDAs?',
        a: 'Standard mutual NDA, signed before the first call. Around half the work in my portfolio is unshowable publicly — happy to walk you through it privately.',
      },
      {
        q: 'What does ownership look like?',
        a: 'You own everything I make for you, full stop. I keep the right to show approved work in my portfolio after launch.',
      },
      {
        q: 'Can you start next week?',
        a: 'Sometimes. My booking horizon is usually 6–10 weeks out — get on a call early so we can hold a slot.',
      },
    ],
  },
  unedited: { headNumber: KIT_HEAD_UNEDITED, headLabel: KIT_HEAD_UNEDITED },
  form: [
    ...KIT_TITLE_FIELDS,
    {
      field: 'items',
      control: 'repeater',
      label: 'Questions',
      itemLabel: 'q',
      min: 1,
      max: 12,
      fields: [
        { field: 'q', control: 'text', label: 'Question' },
        { field: 'a', control: 'textarea', label: 'Answer' },
      ],
    },
  ],
})

export type KitFaqContent = z.infer<typeof faqContent>
