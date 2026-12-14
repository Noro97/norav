import { z } from 'zod'
import { defineBlock, type FieldCondition, type FormField } from '../define-block'
import { galleryItems, linkValue, referenceTo, richText } from '../field-values'
import { isPicture, optionalPicture } from './shared'

/**
 * A section built in the CMS from parts, with no code (A2). Every other block is
 * one fixed component; this one is a list of typed parts, each with its own
 * fields, and a two-column part that holds parts of its own, one level deep.
 * The layout settings choose the width, the alignment, the space around it and
 * the ground it sits on. Coral is the field for an ask (D5): it carries the
 * buttons, and nothing glows.
 */

export const COMPOSER_PART_KINDS = [
  'heading',
  'text',
  'image',
  'gallery',
  'quote',
  'stats',
  'buttons',
  'cards',
  'columns',
] as const
export type ComposerPartKind = (typeof COMPOSER_PART_KINDS)[number]

const PART_LABELS: Record<ComposerPartKind, string> = {
  heading: 'Heading',
  text: 'Rich text',
  image: 'Image',
  gallery: 'Gallery',
  quote: 'Quote',
  stats: 'Stat row',
  buttons: 'Button row',
  cards: 'Card grid',
  columns: 'Two columns',
}

const picture = z
  .string()
  .min(1, 'Choose a picture.')
  .max(300)
  .refine(isPicture, "A library image, or a file in the site's own folder.")

const altText = z.string().trim().min(1, 'Say what the picture shows, for anyone who cannot see it.').max(200)

const headingPart = z.object({
  kind: z.literal('heading'),
  heading: z.string().trim().min(1, 'Write the heading.').max(140),
  size: z.enum(['large', 'medium']).default('large'),
})

const textPart = z.object({
  kind: z.literal('text'),
  body: richText({ max: 1200, required: true }),
  /** The opening paragraph, a size larger. */
  lead: z.boolean().default(false),
})

const imagePart = z.object({
  kind: z.literal('image'),
  image: picture,
  alt: altText,
  caption: z.string().max(160),
  ratio: z.enum(['wide', 'landscape', 'square', 'portrait']).default('wide'),
})

const galleryPart = z.object({
  kind: z.literal('gallery'),
  images: galleryItems({ min: 2, max: 12 }),
})

const quotePart = z.object({
  kind: z.literal('quote'),
  quote: richText({ max: 400, required: true }),
  cite: z.string().max(80),
  role: z.string().max(120),
})

const statsPart = z.object({
  kind: z.literal('stats'),
  stats: z
    .array(
      z.object({
        value: z.string().trim().min(1, 'Write the number.').max(12),
        label: z.string().trim().min(1, 'Say what it counts.').max(80),
      }),
    )
    .min(1)
    .max(4),
})

const buttonsPart = z.object({
  kind: z.literal('buttons'),
  buttons: z
    .array(
      z.object({
        link: linkValue({ required: true, maxLabel: 40 }),
        style: z.enum(['primary', 'outline']).default('primary'),
      }),
    )
    .min(1)
    .max(3),
})

const BLANK_CARD = {
  ref: '',
  title: '',
  text: '',
  image: '',
  link: { label: '', href: '' },
}

const card = z.preprocess(
  (value) =>
    typeof value === 'object' && value !== null && !Array.isArray(value) ? { ...BLANK_CARD, ...value } : value,
  z
    .object({
      /** A page, a post or a collection row the card is made from. Publish fills in its title, line, picture and address. */
      ref: referenceTo(['page', 'post', 'entry']),
      title: z.string().max(120),
      text: richText({ max: 300 }),
      image: optionalPicture,
      link: linkValue({ maxLabel: 40 }),
    })
    .superRefine((value, context) => {
      if (!value.ref && !value.title.trim()) {
        context.addIssue({
          code: 'custom',
          path: ['title'],
          message: 'Write a title, or choose what the card shows.',
        })
      }
    }),
)

const cardsPart = z.object({
  kind: z.literal('cards'),
  cards: z.array(card).min(1).max(6),
  cardColumns: z.enum(['2', '3']).default('3'),
})

/** What a part of each kind starts as, so switching a part's kind leaves no field undefined. */
const BLANK_PARTS: Record<ComposerPartKind, Record<string, unknown>> = {
  heading: { heading: '', size: 'large' },
  text: { body: '', lead: false },
  image: { image: '', alt: '', caption: '', ratio: 'wide' },
  gallery: { images: [] },
  quote: { quote: '', cite: '', role: '' },
  stats: { stats: [] },
  buttons: { buttons: [] },
  cards: { cards: [], cardColumns: '3' },
  columns: { left: [], right: [], split: 'even' },
}

const isPartKind = (value: unknown): value is ComposerPartKind =>
  typeof value === 'string' && (COMPOSER_PART_KINDS as readonly string[]).includes(value)

/** Fills a part's missing fields with its kind's blanks. Anything that isn't a part passes through, to fail as one. */
export function fillPart(value: unknown): unknown {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return value
  const kind = (value as { kind?: unknown }).kind
  return isPartKind(kind) ? { ...BLANK_PARTS[kind], ...value } : value
}

const INNER_OPTIONS = [
  headingPart,
  textPart,
  imagePart,
  galleryPart,
  quotePart,
  statsPart,
  buttonsPart,
  cardsPart,
] as const

const innerPart = z.preprocess(fillPart, z.discriminatedUnion('kind', INNER_OPTIONS))

const columnsPart = z.object({
  kind: z.literal('columns'),
  left: z.array(innerPart).max(8),
  right: z.array(innerPart).max(8),
  /** How the width is shared: evenly, or two thirds to one side. */
  split: z.enum(['even', 'wide-left', 'wide-right']).default('even'),
})

const part = z.preprocess(fillPart, z.discriminatedUnion('kind', [...INNER_OPTIONS, columnsPart]))

const content = z.object({
  parts: z.array(part).min(1).max(24),
})

const settings = z.object({
  /** `narrow` for reading, `content` for the page's columns, `full` to the gutters. */
  width: z.enum(['narrow', 'content', 'full']).default('content'),
  align: z.enum(['start', 'center']).default('start'),
  spacing: z.enum(['tight', 'normal', 'loose']).default('normal'),
  /** `coral` is the field for one ask, as the contact is: the buttons on it take the ground's colour. */
  background: z.enum(['ground', 'raised', 'coral']).default('ground'),
})

const onlyFor = (...kinds: ComposerPartKind[]): FieldCondition => ({
  field: 'kind',
  is: kinds,
})

const linkHelp =
  'A page and section from the list, a path such as /work, an anchor such as #faq, or an https:// address.'

/** The fields of one part, every kind's, each shown only for its own kind. */
function partFields(kinds: readonly ComposerPartKind[], nested: FormField[] = []): FormField[] {
  return [
    {
      field: 'kind',
      control: 'select',
      label: 'Part',
      localized: false,
      options: kinds.map((kind) => ({ value: kind, label: PART_LABELS[kind] })),
    },
    {
      field: 'heading',
      control: 'text',
      label: 'Heading',
      when: onlyFor('heading'),
    },
    {
      field: 'size',
      control: 'select',
      label: 'Size',
      localized: false,
      when: onlyFor('heading'),
      options: [
        { value: 'large', label: 'Large: opens the section' },
        { value: 'medium', label: 'Medium: a heading inside it' },
      ],
    },
    {
      field: 'body',
      control: 'richText',
      label: 'Text',
      when: onlyFor('text'),
    },
    {
      field: 'lead',
      control: 'boolean',
      label: 'Larger, as an opening paragraph',
      localized: false,
      when: onlyFor('text'),
    },
    {
      field: 'image',
      control: 'media',
      label: 'Picture',
      localized: false,
      accept: 'image',
      when: onlyFor('image'),
    },
    {
      field: 'alt',
      control: 'text',
      label: 'What it shows (alt text)',
      when: onlyFor('image'),
    },
    {
      field: 'caption',
      control: 'text',
      label: 'Caption',
      when: onlyFor('image'),
      width: 'half',
    },
    {
      field: 'ratio',
      control: 'select',
      label: 'Frame',
      localized: false,
      when: onlyFor('image'),
      width: 'half',
      help: 'The picture fills the frame and is cropped to it.',
      options: [
        { value: 'wide', label: 'Wide, 16:9' },
        { value: 'landscape', label: 'Landscape, 4:3' },
        { value: 'square', label: 'Square' },
        { value: 'portrait', label: 'Portrait, 3:4' },
      ],
    },
    {
      field: 'images',
      control: 'gallery',
      label: 'Pictures',
      when: onlyFor('gallery'),
      help: 'Each opens larger on the page. Real captures only.',
    },
    {
      field: 'quote',
      control: 'richText',
      label: 'Quote',
      when: onlyFor('quote'),
    },
    {
      field: 'cite',
      control: 'text',
      label: 'Who said it',
      when: onlyFor('quote'),
      width: 'half',
    },
    {
      field: 'role',
      control: 'text',
      label: 'Their role',
      when: onlyFor('quote'),
      width: 'half',
    },
    {
      field: 'stats',
      control: 'repeater',
      label: 'Stats',
      itemLabel: 'label',
      when: onlyFor('stats'),
      fields: [
        {
          field: 'value',
          control: 'text',
          label: 'Number',
          width: 'half',
          placeholder: '4×',
        },
        {
          field: 'label',
          control: 'text',
          label: 'What it counts',
          width: 'half',
        },
      ],
    },
    {
      field: 'buttons',
      control: 'repeater',
      label: 'Buttons',
      itemLabel: 'link.label',
      when: onlyFor('buttons'),
      fields: [
        { field: 'link', control: 'link', label: 'Button', help: linkHelp },
        {
          field: 'style',
          control: 'select',
          label: 'Look',
          localized: false,
          options: [
            { value: 'primary', label: 'Solid: the main action' },
            { value: 'outline', label: 'Outline: a second choice' },
          ],
        },
      ],
    },
    {
      field: 'cards',
      control: 'repeater',
      label: 'Cards',
      itemLabel: 'title',
      when: onlyFor('cards'),
      fields: [
        {
          field: 'ref',
          control: 'reference',
          label: 'Made from',
          to: ['page', 'post', 'entry'],
          help: 'Optional. Its title, line, picture and address fill whatever the card leaves empty, and follow it when it changes.',
        },
        { field: 'title', control: 'text', label: 'Title' },
        { field: 'text', control: 'richText', label: 'Line' },
        {
          field: 'image',
          control: 'media',
          label: 'Picture',
          localized: false,
          accept: 'image',
        },
        {
          field: 'link',
          control: 'link',
          label: 'Opens',
          help: 'The card’s title becomes the link. ' + linkHelp,
        },
      ],
    },
    {
      field: 'cardColumns',
      control: 'select',
      label: 'Cards in a row',
      localized: false,
      when: onlyFor('cards'),
      help: 'On a wide screen. A phone shows one.',
      options: [
        { value: '3', label: 'Three' },
        { value: '2', label: 'Two' },
      ],
    },
    ...nested,
  ]
}

const INNER_KINDS = COMPOSER_PART_KINDS.filter((kind) => kind !== 'columns')

const COLUMN_FIELDS: FormField[] = [
  {
    field: 'split',
    control: 'select',
    label: 'Width',
    localized: false,
    when: onlyFor('columns'),
    options: [
      { value: 'even', label: 'Half and half' },
      { value: 'wide-left', label: 'Two thirds on the left' },
      { value: 'wide-right', label: 'Two thirds on the right' },
    ],
  },
  {
    field: 'left',
    control: 'repeater',
    label: 'Left column',
    when: onlyFor('columns'),
    max: 8,
    fields: partFields(INNER_KINDS),
  },
  {
    field: 'right',
    control: 'repeater',
    label: 'Right column',
    when: onlyFor('columns'),
    max: 8,
    fields: partFields(INNER_KINDS),
  },
]

const half = {
  width: 'half' as const,
  source: 'settings' as const,
  localized: false,
}

export const composerBlock = defineBlock({
  type: 'composer',
  label: 'Composer',
  tier: 1,
  singleton: false,
  group: 'Build your own',
  description:
    'A section you build from parts: headings, rich text, images, a gallery, a quote, stats, buttons, cards and two columns.',
  content,
  settings,
  defaults: {
    content: {
      parts: [
        {
          kind: 'heading',
          heading: 'A section built from parts',
          size: 'large',
        },
        {
          kind: 'text',
          body: 'Write the first paragraph here. Select words to make them <strong>bold</strong>, <em>italic</em> or a link.',
          lead: true,
        },
      ],
    },
    settings: {
      width: 'content',
      align: 'start',
      spacing: 'normal',
      background: 'ground',
    },
  },
  form: [
    {
      field: 'parts',
      control: 'repeater',
      label: 'Parts',
      itemLabel: 'heading',
      help: 'Top to bottom, as the page shows them. Change a part’s kind and its fields change with it.',
      fields: partFields(COMPOSER_PART_KINDS, COLUMN_FIELDS),
    },
    {
      ...half,
      field: 'width',
      control: 'select',
      label: 'Width',
      options: [
        { value: 'narrow', label: 'Narrow, for reading' },
        { value: 'content', label: 'The page’s columns' },
        { value: 'full', label: 'Full, to the edges' },
      ],
    },
    {
      ...half,
      field: 'align',
      control: 'select',
      label: 'Alignment',
      options: [
        { value: 'start', label: 'Left' },
        { value: 'center', label: 'Centred' },
      ],
    },
    {
      ...half,
      field: 'spacing',
      control: 'select',
      label: 'Space around it',
      options: [
        { value: 'tight', label: 'Tight' },
        { value: 'normal', label: 'As other sections' },
        { value: 'loose', label: 'Generous' },
      ],
    },
    {
      ...half,
      field: 'background',
      control: 'select',
      label: 'Ground',
      help: 'Coral is for one ask, such as a closing call to action.',
      options: [
        { value: 'ground', label: 'The page' },
        { value: 'raised', label: 'Raised panel' },
        { value: 'coral', label: 'Coral field' },
      ],
    },
  ],
})

export type ComposerContent = z.infer<typeof content>
export type ComposerSettings = z.infer<typeof settings>
export type ComposerPart = ComposerContent['parts'][number]
export type ComposerInnerPart = z.infer<typeof innerPart>
export type ComposerCard = z.infer<typeof card>
export { PART_LABELS as COMPOSER_PART_LABELS }
