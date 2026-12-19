import { z } from 'zod'
import { defineBlock } from '../define-block'
import { isPicture, linkTarget } from './shared'

/**
 * A list of pages: the case studies, or the live demos.
 *
 * It holds which pages, in which order, and never their copy. Each card reads
 * the title, description and stack from the first section of the page it opens,
 * so a demo is described in one place, and the home page, `/work` and the page
 * itself can't disagree. A page that isn't published drops out of the list,
 * the way a menu item does, and a list with nothing left in it hides.
 */
/**
 * A card's picture, in place of its page's first figure. Optional with no default, so an item
 * saved before the field parses, and publishes, as it did. The form's empty choice arrives as
 * '', and means none.
 */
const image = z.preprocess(
  (value) => (value === '' ? undefined : value),
  z
    .string()
    .max(300)
    .refine(isPicture, "A card's picture is a library image or a file in the site's own folder, a path that starts with /.")
    .optional(),
)

/**
 * A page, and optionally the picture its card shows. The size is the library's, which publish
 * copies beside a library image so the card holds its frame before the file arrives; nobody
 * types it, so the form has no input for it.
 */
const item = z.object({
  page: z.string().min(1).max(120),
  image,
  width: z.number().int().positive().optional(),
  height: z.number().int().positive().optional(),
})

const content = z.object({
  sectionLabel: z.string().max(60),
  title: z.string().min(1).max(120),
  intro: z.string().max(400),
  /** Above each card's title: "Demo", "Case study". */
  cardLabel: z.string().max(40),
  /** The link on each card. */
  ctaLabel: z.string().min(1).max(40),
  items: z.array(item).min(1).max(12),
  /**
   * A line under the list that links elsewhere: the home page's case studies point to the
   * demos on `/work` this way (D4, S29). Optional with no default, so a list saved before the
   * fields publishes as it did; no words or no link draws no line. The link is content, not a
   * setting, so the site gives a path the page's language, as it does every content link.
   */
  linkLabel: z.string().max(80).optional(),
  linkHref: linkTarget.optional(),
})

/**
 * Rows, ruled like a table of contents; cards, each page as a wide band of its picture with what
 * it is on a panel over the band's lower edge (comp B, S28); or tiles, smaller cards two across,
 * the picture over the words, as `/work` lists the demos under the case studies (S30). A
 * migration can write any value here, since publish passes settings through, so the site draws
 * rows for anything it doesn't know.
 */
/**
 * Which side a card's picture takes from 1024 px, where cards set it beside their words: the
 * left, the right, or each in turn, starting on the right. Optional with no default, so a list
 * saved before the setting publishes as it did and draws its pictures on the right; the form's
 * first choice arrives as '', and means the right.
 */
const PICTURE_SIDES = ['left', 'right', 'alternate'] as const
const pictureSide = z.preprocess((value) => (value === '' ? undefined : value), z.enum(PICTURE_SIDES).optional())

const settings = z.object({ layout: z.enum(['rows', 'cards', 'tiles']).default('rows'), pictureSide })

export const workIndexBlock = defineBlock({
  type: 'work_index',
  label: 'Work list',
  tier: 1,
  description: 'Cards for case studies or demos, each read from the page it opens.',
  content,
  settings,
  defaults: {
    content: {
      sectionLabel: 'Live demos',
      title: 'Four demos you can run in the browser.',
      intro: '',
      cardLabel: 'Demo',
      ctaLabel: 'Open the demo',
      items: [{ page: 'demos/nexusroute' }],
    },
    settings: { layout: 'rows' },
  },
  unedited: {
    'items.*.width': 'Publish copies the size from the library, so the frame holds before the file arrives.',
    'items.*.height': 'Publish copies the size from the library, so the frame holds before the file arrives.',
  },
  form: [
    { field: 'sectionLabel', control: 'text', label: 'Eyebrow' },
    { field: 'title', control: 'text', label: 'Title', help: 'The page\'s H1 when this list opens the page.' },
    { field: 'intro', control: 'textarea', label: 'Intro' },
    { field: 'cardLabel', control: 'text', label: 'Label on each card' },
    { field: 'ctaLabel', control: 'text', label: 'Link on each card' },
    {
      field: 'items',
      control: 'repeater',
      label: 'Pages',
      itemLabel: 'page',
      min: 1,
      max: 12,
      help: 'Each card shows the title, description and stack of its page\'s first section. A page that isn\'t published is left out.',
      fields: [
        { field: 'page', control: 'page', label: 'Page', localized: false },
        {
          field: 'image',
          control: 'media',
          label: 'Picture',
          localized: false,
          help: 'Shown when the list draws cards or tiles. Empty shows the first screenshot of the page\'s case study, or its diagram.',
        },
      ],
    },
    {
      field: 'linkLabel',
      control: 'text',
      label: 'Line under the list',
      help: 'A link after the last page, such as the demos on /work. Leave empty for none.',
    },
    {
      field: 'linkHref',
      control: 'text',
      label: 'Its link',
      localized: false,
      help: 'A page of this site, such as /work. Clear it to take the line away in both languages.',
    },
    {
      field: 'layout',
      control: 'select',
      label: 'Layout',
      source: 'settings',
      localized: false,
      help: 'Rows list each page under a rule. Cards show each page\'s picture large; tiles show it smaller, two across. Both leave out the eyebrow and the label on each card.',
      options: [
        { value: 'rows', label: 'Rows' },
        { value: 'cards', label: 'Cards' },
        { value: 'tiles', label: 'Tiles' },
      ],
    },
    {
      field: 'pictureSide',
      control: 'select',
      label: 'Picture side',
      source: 'settings',
      localized: false,
      when: { field: 'layout', is: 'cards', source: 'settings' },
      help: 'Where each card\'s picture sits beside its words on a wide screen. On a phone the picture is always above them.',
      options: [
        { value: '', label: 'Right' },
        { value: 'left', label: 'Left' },
        { value: 'alternate', label: 'Alternate, starting on the right' },
      ],
    },
  ],
})

export type WorkIndexContent = z.infer<typeof content>
export type WorkIndexSettings = z.infer<typeof settings>
