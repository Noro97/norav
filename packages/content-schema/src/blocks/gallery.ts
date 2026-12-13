import { z } from 'zod'
import { defineBlock } from '../define-block'
import { BLOCK_HEAD_FIELDS, blockHead, isPicture, linkField, linkTarget } from './shared'

/**
 * Real captures as a section of their own (deleted in 67e6205, back in S33). Every picture sits
 * in a frame the page reserves from the first paint and fills it, so nothing moves when a file
 * arrives and no size has to be known. A picture with a link opens that page.
 */
const content = blockHead.extend({
  images: z
    .array(
      z.object({
        image: z.string().min(1).max(300).refine(isPicture, "A library image, or a file in the site's own folder."),
        /** What the picture shows, for anyone who can't see it. */
        alt: z.string().min(1).max(200),
        caption: z.string().max(160),
        href: linkTarget,
      }),
    )
    .min(1)
    .max(12),
})

const settings = z.object({
  /** `mosaic`: the first picture large, the rest beside and under it. `strip`: one row that scrolls sideways. */
  layout: z.enum(['mosaic', 'strip']).default('mosaic'),
})

export const galleryBlock = defineBlock({
  type: 'gallery',
  label: 'Gallery',
  tier: 1,
  singleton: false,
  description: 'Real captures in a mosaic or a sideways strip, each with a caption and an optional link.',
  content,
  settings,
  defaults: {
    content: {
      title: 'From the work.',
      intro: '',
      images: [{ image: '/assets/img/norayr-avetisyan.webp', alt: 'A picture', caption: '', href: '' }],
    },
    settings: { layout: 'mosaic' },
  },
  form: [
    ...BLOCK_HEAD_FIELDS,
    {
      field: 'images',
      control: 'repeater',
      label: 'Pictures',
      itemLabel: 'alt',
      min: 1,
      max: 12,
      help: 'Real captures only.',
      fields: [
        { field: 'image', control: 'media', label: 'Picture', localized: false },
        { field: 'alt', control: 'text', label: 'What it shows (alt text)' },
        { field: 'caption', control: 'text', label: 'Caption' },
        linkField('href', 'Opens'),
      ],
    },
    {
      field: 'layout',
      control: 'select',
      label: 'Layout',
      source: 'settings',
      localized: false,
      options: [
        { value: 'mosaic', label: 'Mosaic' },
        { value: 'strip', label: 'Sideways strip' },
      ],
    },
  ],
})

export type GalleryContent = z.infer<typeof content>
export type GallerySettings = z.infer<typeof settings>
