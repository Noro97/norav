import { z } from 'zod'
import { defineBlock } from '../define-block'
import { linkField, linkTarget } from './shared'

/**
 * A call to action that can go anywhere, as many times as a page needs one: under a case study,
 * at the end of /work or /about. `contact_cta` is the one place with the address; this one points
 * at a page. It merges the two banners the site had (`cta_banner` and the kit's `kit_cta_banner`,
 * deleted in 67e6205 and 2bbd12c): a large word behind the panel, a title, a line, two buttons.
 */
const content = z.object({
  /** The oversized word drawn behind the panel. Empty leaves the panel plain. */
  backdrop: z.string().max(24),
  title: z.string().min(1).max(160),
  body: z.string().max(400),
  primaryLabel: z.string().min(1).max(40),
  secondaryLabel: z.string().max(60),
})

const settings = z.object({
  primaryHref: linkTarget.default('/contact'),
  secondaryHref: linkTarget.default(''),
  /** `raised` sits on the page's raised colour; `coral` is the accent field, for the one ask a page ends on. */
  tone: z.enum(['raised', 'coral']).default('raised'),
})

export const ctaBannerBlock = defineBlock({
  type: 'cta_banner',
  label: 'Call to action',
  tier: 1,
  singleton: false,
  description: 'A large title, a line and up to two buttons, with an oversized word behind. Repeatable.',
  content,
  settings,
  defaults: {
    content: {
      backdrop: 'Hello',
      title: 'Hiring a senior fullstack engineer?',
      body: '',
      primaryLabel: 'Get in touch',
      secondaryLabel: '',
    },
    settings: { primaryHref: '/contact', secondaryHref: '', tone: 'raised' },
  },
  form: [
    { field: 'backdrop', control: 'text', label: 'Word behind the panel', help: 'Empty leaves the panel plain.' },
    { field: 'title', control: 'text', label: 'Title' },
    { field: 'body', control: 'textarea', label: 'Line under the title' },
    { field: 'primaryLabel', control: 'text', label: 'Button' },
    { ...linkField('primaryHref', 'Button link'), source: 'settings' },
    { field: 'secondaryLabel', control: 'text', label: 'Second button', help: 'Empty hides it.' },
    { ...linkField('secondaryHref', 'Second button link'), source: 'settings' },
    {
      field: 'tone',
      control: 'select',
      label: 'Colour',
      source: 'settings',
      localized: false,
      options: [
        { value: 'raised', label: 'Raised panel' },
        { value: 'coral', label: 'Coral field' },
      ],
    },
  ],
})

export type CtaBannerContent = z.infer<typeof content>
export type CtaBannerSettings = z.infer<typeof settings>
