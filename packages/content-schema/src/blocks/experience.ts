import { z } from 'zod'
import { defineBlock } from '../define-block'
import { EYEBROW_UNEDITED, SECTION_HEADER_FIELDS, linkTarget, sectionHeader } from './shared'

/**
 * The rows live in the `experience` collection — the block only owns the
 * heading and how the timeline is presented.
 */
const content = sectionHeader.extend({
  /** The compact list's link to the full one. Optional with no default, like `compact`. */
  linkLabel: z.string().max(60).optional(),
})

/**
 * How many roles, from the newest: the home page shows three (S29). Optional with no default,
 * so a block saved before it shows every role. The admin saves a cleared number field as 0,
 * which means every role too.
 */
const limit = z.preprocess(
  (value) => (value === 0 ? undefined : value),
  z.number().int().min(1).max(20).optional(),
)

const settings = z.object({
  showImages: z.boolean(),
  /** Roles side by side with no timeline, for the home page. The full timeline is the default. */
  compact: z.boolean().optional(),
  /** Publish passes settings to the page unchecked, so the admin's save is the one gate on this link. */
  linkHref: linkTarget.optional(),
  limit,
})

export const experienceBlock = defineBlock({
  type: 'experience',
  label: 'Experience',
  tier: 1,
  singleton: true,
  description: 'Career timeline, in full or the newest roles side by side. The roles themselves are edited as a collection.',
  content,
  settings,
  defaults: {
    content: { sectionLabel: 'Career', title: 'Experience', description: '' },
    settings: { showImages: true },
  },
  unedited: {
    ...EYEBROW_UNEDITED,
    showImages: 'No list of roles draws a picture. Kept so saved settings stay valid.',
  },
  form: [
    ...SECTION_HEADER_FIELDS,
    { field: 'compact', control: 'boolean', label: 'Roles side by side, no timeline', source: 'settings' },
    {
      field: 'limit',
      control: 'number',
      label: 'Roles shown',
      source: 'settings',
      help: 'Counted from the newest. Empty or 0 shows every role.',
    },
    { field: 'linkLabel', control: 'text', label: 'Link text', help: 'Shown under the compact list.' },
    { field: 'linkHref', control: 'text', label: 'Link', source: 'settings' },
    {
      field: 'entries',
      control: 'collection',
      label: 'Roles',
      collection: 'experience',
      localized: false,
      help: 'Edited in the Experience collection.',
    },
  ],
})

export type ExperienceBlockContent = z.infer<typeof content>
export type ExperienceSettings = z.infer<typeof settings>
