import { z } from 'zod'
import { defineBlock } from '../define-block'
import { BLOCK_HEAD_FIELDS, blockHead, linkField, linkTarget, optionalPicture } from './shared'

export const BENTO_SIZES = ['small', 'wide', 'tall', 'large'] as const

/**
 * A mosaic of tiles of four sizes (BentoGrid, deleted in 60c3e69, back in S33). The old one's
 * layout was code and only its words were the CMS's; here the editor picks each tile's size, and
 * the grid packs them densely. A tile holds a large value or a picture, a title and a line, and
 * may open a page. `live` puts the green dot beside it, for a state that is true now.
 */
const content = blockHead.extend({
  tiles: z
    .array(
      z.object({
        size: z.enum(BENTO_SIZES),
        value: z.string().max(24),
        title: z.string().min(1).max(80),
        body: z.string().max(300),
        image: optionalPicture,
        href: linkTarget,
        live: z.boolean(),
      }),
    )
    .min(1)
    .max(12),
})

const settings = z.object({})

export const bentoGridBlock = defineBlock({
  type: 'bento_grid',
  label: 'Bento grid',
  tier: 1,
  singleton: false,
  description: 'A mosaic of tiles in four sizes: a large value or a picture, a title, a line, an optional link.',
  content,
  settings,
  defaults: {
    content: {
      title: 'At a glance.',
      intro: '',
      tiles: [{ size: 'wide', value: '8+', title: 'years of TypeScript', body: '', image: '', href: '', live: false }],
    },
    settings: {},
  },
  form: [
    ...BLOCK_HEAD_FIELDS,
    {
      field: 'tiles',
      control: 'repeater',
      label: 'Tiles',
      itemLabel: 'title',
      min: 1,
      max: 12,
      fields: [
        {
          field: 'size',
          control: 'select',
          label: 'Size',
          localized: false,
          options: [
            { value: 'small', label: 'Small: one cell' },
            { value: 'wide', label: 'Wide: two cells across' },
            { value: 'tall', label: 'Tall: two cells down' },
            { value: 'large', label: 'Large: two by two' },
          ],
        },
        { field: 'value', control: 'text', label: 'Large value', help: 'A number or a short word, drawn large. Empty for none.' },
        { field: 'title', control: 'text', label: 'Title' },
        { field: 'body', control: 'textarea', label: 'Line' },
        { field: 'image', control: 'media', label: 'Picture', localized: false, help: 'Fills the tile behind the words.' },
        linkField('href', 'Opens'),
        { field: 'live', control: 'boolean', label: 'Green dot: true now', localized: false },
      ],
    },
  ],
})

export type BentoGridContent = z.infer<typeof content>
export type BentoGridSettings = z.infer<typeof settings>
