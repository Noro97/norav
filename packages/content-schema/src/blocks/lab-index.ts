import { z } from 'zod'
import { defineBlock } from '../define-block'
import { EYEBROW_FIELD, SECTION_HEADER_FIELDS, sectionHeader } from './shared'

/**
 * The Lab's index, `/lab`: its heading, and every exhibit in the `lab` collection as a card,
 * under the heading of its group, in the order docs/plan/lab.md agreed: Projects, then Games.
 * A card leads to the exhibit's own page. The exhibits are edited in the collection.
 */
const content = sectionHeader.extend({
  /**
   * Each group's heading. A group with no exhibit draws nothing. Versions 52 to 54 also
   * carry a WebGL heading, a group the owner dropped on 2026-12-15, which reading drops.
   */
  groups: z.object({
    projects: z.string().min(1).max(60),
    games: z.string().min(1).max(60),
  }),
})

const settings = z.object({})

export const labIndexBlock = defineBlock({
  type: 'lab_index',
  label: 'Lab index',
  tier: 1,
  singleton: true,
  description: 'Every Lab exhibit as a card, under its group. The exhibits are edited in the Lab collection.',
  content,
  settings,
  defaults: {
    content: {
      sectionLabel: 'Lab',
      title: 'Experiments',
      description: '',
      groups: { projects: 'Projects', games: 'Games' },
    },
    settings: {},
  },
  form: [
    EYEBROW_FIELD,
    ...SECTION_HEADER_FIELDS,
    {
      field: 'groups',
      control: 'group',
      label: 'Group headings',
      fields: [
        { field: 'projects', control: 'text', label: 'Projects' },
        { field: 'games', control: 'text', label: 'Games' },
      ],
    },
    {
      field: 'entries',
      control: 'collection',
      label: 'Exhibits',
      collection: 'lab',
      localized: false,
      help: 'Edited in the Lab collection: its group, its order there, and its page at /lab/<id>.',
    },
  ],
})

export type LabIndexContent = z.infer<typeof content>
