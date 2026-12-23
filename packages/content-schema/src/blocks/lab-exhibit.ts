import { z } from 'zod'
import { defineBlock } from '../define-block'
import { SLUG } from '../field-values'
import { LAB_RESERVED_IDS } from '../lab-pages'

/**
 * One Lab exhibit's page, `/lab/<id>`: the exhibit running in a frame from the Lab's deployment,
 * filling the window under the site's header. The name and the poster the stage shows until the
 * exhibit has drawn come from the exhibit's row in the `lab` collection. "How it works" stays
 * inside the exhibit (docs/plan/lab.md, "The embed contract").
 *
 * Since 2026-12-17 the page draws no link back and no full-screen button (owner): the three
 * labels below are kept, as blocks are, but nothing shows them and the form leaves them out.
 */
const content = z.object({
  /** The link to the Lab's index, above the stage. */
  backLabel: z.string().min(1).max(40),
  /** The button that puts the stage in full screen. */
  fullscreenLabel: z.string().min(1).max(40),
  /** The same button while the stage is in full screen. */
  exitLabel: z.string().min(1).max(40),
})

const settings = z.object({
  /** The exhibit's id in the Lab's catalog, which is also its row's slug in the Lab collection. */
  exhibit: z
    .string()
    .regex(SLUG, 'Lowercase words separated by -')
    .refine((id) => !LAB_RESERVED_IDS.includes(id), { message: 'embed, assets and posters are the Lab’s own paths' }),
})

const LABEL_UNEDITED = 'The page has had no link back and no full-screen button since 2026-12-17. Kept so saved content stays valid.'

export const labExhibitBlock = defineBlock({
  type: 'lab_exhibit',
  label: 'Lab exhibit',
  tier: 1,
  singleton: true,
  description: 'One Lab exhibit, running on this page. Its name, line and poster come from its row in the Lab collection.',
  content,
  settings,
  defaults: {
    content: { backLabel: 'Lab', fullscreenLabel: 'Full screen', exitLabel: 'Exit full screen' },
    settings: { exhibit: 'legal' },
  },
  unedited: {
    backLabel: LABEL_UNEDITED,
    fullscreenLabel: LABEL_UNEDITED,
    exitLabel: LABEL_UNEDITED,
  },
  form: [
    {
      field: 'exhibit',
      control: 'text',
      label: 'Exhibit',
      source: 'settings',
      help: 'Its id in the Lab, the same as its row’s slug in the Lab collection: legal, thermal, qr-tree…',
    },
  ],
})

export type LabExhibitContent = z.infer<typeof content>
export type LabExhibitSettings = z.infer<typeof settings>
