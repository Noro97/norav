import { z } from 'zod'
import { defineBlock } from '../define-block'
import { EYEBROW_UNEDITED, SECTION_HEADER_FIELDS, sectionHeader } from './shared'

const LINKEDIN_PROFILE = /^https:\/\/([a-z]+\.)?linkedin\.com\/in\/[^\\\s]+$/i

/**
 * What people I've worked with say, on cards. The site shows a card only once it has a name and
 * a role, and the section only with two such cards, so a quote can wait here for its details.
 */
const content = sectionHeader.extend({
  quotes: z
    .array(
      z.object({
        /** What the quote is about, in a word or two. */
        tag: z.string().max(40).default(''),
        /** Without its quotation marks: the site draws the page language's own. */
        quote: z.string().min(1).max(400),
        /** A person's name is the same in every language. */
        author: z.string().max(80),
        role: z.string().max(80),
        company: z.string().max(80).default(''),
        linkedin: z
          .string()
          .max(300)
          .refine((value) => value === '' || LINKEDIN_PROFILE.test(value), {
            message: 'A profile such as https://www.linkedin.com/in/name/, or nothing',
          })
          .default(''),
      }),
    )
    .min(1)
    .max(9),
})

const settings = z.object({})

export const testimonialsBlock = defineBlock({
  type: 'testimonials',
  label: 'Testimonials',
  tier: 1,
  singleton: false,
  description: 'What people say, on cards: three across on a computer, a swipe on a phone. It shows once two quotes have a name and a role.',
  content,
  settings,
  defaults: {
    content: {
      sectionLabel: 'Testimonials',
      title: 'What people say',
      description: '',
      quotes: [{ tag: '', quote: '—', author: '', role: '', company: '', linkedin: '' }],
    },
    settings: {},
  },
  unedited: EYEBROW_UNEDITED,
  form: [
    ...SECTION_HEADER_FIELDS,
    {
      field: 'quotes',
      control: 'repeater',
      label: 'Quotes',
      itemLabel: 'author',
      min: 1,
      max: 9,
      fields: [
        { field: 'tag', control: 'text', label: 'Topic' },
        { field: 'quote', control: 'textarea', label: 'Quote', help: 'Without quotation marks. The site adds them.' },
        { field: 'author', control: 'text', label: 'Name', localized: false, help: 'Without a name and a role the card stays hidden.' },
        { field: 'role', control: 'text', label: 'Role' },
        { field: 'company', control: 'text', label: 'Company', localized: false },
        { field: 'linkedin', control: 'text', label: 'LinkedIn profile', localized: false, placeholder: 'https://www.linkedin.com/in/name/' },
      ],
    },
  ],
})

export type TestimonialsContent = z.infer<typeof content>
export type TestimonialsSettings = z.infer<typeof settings>
