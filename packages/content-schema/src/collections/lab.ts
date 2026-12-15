import { z } from 'zod'
import { defineCollection } from '../define-collection'
import { LAB_GROUPS } from '../lab-pages'

/**
 * The Lab's exhibits, as this site lists them.
 *
 * Creative-Lab is its own app and deployment (docs/plan D7), so this site can't
 * read its catalog: it holds its own short copy of the part it shows. A row is a
 * title, one line, a poster, an optional clip, its group on the Lab's index and
 * where it leads. Its slug is the exhibit's id in the Lab.
 *
 * The link is stored, not derived: the exhibit's page, `/lab/<id>`, is a page of
 * this site in the CMS page tree, whose `lab_exhibit` section names the same id
 * (docs/plan/lab.md, "The embed contract").
 */
const data = z.object({
  /** Where the row leads: the exhibit's page, `/lab/<id>`. */
  href: z
    .string()
    .min(1)
    .max(300)
    .refine((value) => value.startsWith('/lab/') || value.startsWith('https://'), {
      message: 'Starts with /lab/ or https://',
    }),
  /** A real capture of the exhibit (docs/plan D12), 16:10. A row without one isn't shown in the teaser. */
  poster: z.string().max(300),
  /** A few silent seconds of the exhibit running. Loads only when someone points at the card. */
  clip: z.string().max(300),
  /** Its group on the Lab's index. Rows written before the index had groups read as Projects. */
  group: z.enum(LAB_GROUPS).optional(),
})

const content = z.object({
  title: z.string().min(1).max(80),
  /** Room for the Lab catalog's lines, which this collection copies: the longest is 165 characters. */
  line: z.string().min(1).max(200),
})

export const labCollection = defineCollection({
  key: 'lab',
  label: 'Lab',
  description: 'Exhibits in Creative-Lab, in the order the teaser shows them.',
  titleField: 'title',
  card: { text: 'line', href: 'href', image: 'poster' },
  data,
  content,
  defaults: {
    data: { href: '/lab/', poster: '', clip: '', group: 'projects' },
    content: { title: 'New exhibit', line: 'One line on what it is.' },
  },
  form: [
    { field: 'title', control: 'text', label: 'Title' },
    { field: 'line', control: 'textarea', label: 'One line', help: 'What it is, in a sentence.' },
    {
      field: 'href',
      control: 'text',
      label: 'Link',
      source: 'data',
      localized: false,
      help: 'Where the card leads: the exhibit’s page, such as /lab/thermal.',
    },
    {
      field: 'group',
      control: 'select',
      label: 'Group',
      source: 'data',
      localized: false,
      options: [
        { value: 'projects', label: 'Projects' },
        { value: 'webgl', label: 'WebGL' },
        { value: 'games', label: 'Games' },
      ],
      help: 'Where the Lab’s index lists it.',
    },
    {
      field: 'poster',
      control: 'media',
      label: 'Poster',
      source: 'data',
      localized: false,
      help: 'A real capture of the exhibit, 16:10. Without one the row is not shown in the teaser.',
    },
    {
      field: 'clip',
      control: 'media',
      label: 'Clip',
      source: 'data',
      localized: false,
      accept: 'video',
      help: 'Optional: a few silent seconds. Plays only while the card is pointed at or focused, never under reduced motion.',
    },
  ],
})

export type LabData = z.infer<typeof data>
export type LabContent = z.infer<typeof content>
