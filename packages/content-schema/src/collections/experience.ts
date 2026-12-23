import { z } from 'zod'
import { defineCollection } from '../define-collection'

/** A year and a month, `2018-08`. Empty is no date, which is what the admin saves for a cleared field. */
const month = z
  .string()
  .regex(/^(\d{4}-(0[1-9]|1[0-2]))?$/, 'A year and a month, like 2018-08')
  .optional()

/**
 * `start` and `end` are the period as data, for the time axis: the period
 * itself is copy (0042). No `end` means the role is current. Both are optional
 * with no default, so a row written before them still parses.
 */
const data = z
  .object({
    stack: z.array(z.object({ name: z.string().min(1).max(40) })).max(12),
    image: z.string().max(200),
    start: month,
    end: month,
  })
  .superRefine(({ start, end }, context) => {
    if (!end) return
    if (!start) context.addIssue({ code: 'custom', path: ['end'], message: 'An end needs a start' })
    else if (end < start) context.addIssue({ code: 'custom', path: ['end'], message: 'The end comes before the start' })
  })

// The period is copy, not data: months are words, and Russian names them differently (0042).
const content = z.object({
  role: z.string().min(1).max(120),
  company: z.string().min(1).max(80),
  /** How the work is arranged and how much of the week it takes, a line of its own on the page. */
  type: z.string().max(120),
  period: z.string().min(1).max(60),
  description: z.string().min(1).max(600),
  achievements: z.array(z.object({ text: z.string().min(1).max(400) })).max(8),
})

export const experienceCollection = defineCollection({
  key: 'experience',
  label: 'Experience',
  description: 'Roles in the career timeline: the main current job first, then the rest from the newest.',
  titleField: 'company',
  card: { text: 'role' },
  data,
  content,
  defaults: {
    data: { stack: [], image: '' },
    content: { role: '', company: '', type: '', period: '', description: '', achievements: [] },
  },
  unedited: { image: 'No list of roles draws a picture. Kept so saved rows stay valid.' },
  form: [
    { field: 'role', control: 'text', label: 'Role' },
    { field: 'company', control: 'text', label: 'Company' },
    { field: 'type', control: 'text', label: 'Format and load', help: 'Contract or staff, full-time or part-time, remote. Its own line under the dates.' },
    { field: 'period', control: 'text', label: 'Period' },
    { field: 'description', control: 'textarea', label: 'Summary' },
    {
      field: 'achievements',
      control: 'repeater',
      label: 'Achievements',
      itemLabel: 'text',
      max: 8,
      fields: [{ field: 'text', control: 'textarea', label: 'Achievement' }],
    },
    {
      field: 'stack',
      control: 'repeater',
      label: 'Stack',
      itemLabel: 'name',
      max: 12,
      source: 'data',
      fields: [{ field: 'name', control: 'text', label: 'Technology' }],
    },
    {
      field: 'start',
      control: 'text',
      label: 'Started',
      source: 'data',
      placeholder: '2018-08',
      help: 'Year and month, for the time axis. The period above is what the page prints.',
    },
    {
      field: 'end',
      control: 'text',
      label: 'Ended',
      source: 'data',
      placeholder: '2020-05',
      help: 'Year and month. Leave empty for the current role.',
    },
  ],
})

export type ExperienceData = z.infer<typeof data>
export type ExperienceContent = z.infer<typeof content>
