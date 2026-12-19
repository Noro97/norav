import { z } from 'zod'
import { defineBlock } from '../define-block'
import { linkField, linkTarget } from './shared'

/**
 * The band that opens the work (deleted in 60c3e69, back in S33): a large title, a line and a link
 * to all of it, beside a radar the site draws itself. On a page whose first
 * section it is, its title is the H1.
 */
const content = z.object({
  title: z.string().min(1).max(120),
  body: z.string().max(400),
  linkLabel: z.string().max(60),
})

const settings = z.object({
  linkHref: linkTarget.default('/work'),
})

export const projectsIntroBlock = defineBlock({
  type: 'projects_intro',
  label: 'Work intro',
  tier: 1,
  singleton: false,
  description: 'A large title, a line and a link to all of it, beside a moving radar.',
  content,
  settings,
  defaults: {
    content: { title: 'Selected work.', body: '', linkLabel: 'All work' },
    settings: { linkHref: '/work' },
  },
  form: [
    { field: 'title', control: 'text', label: 'Title' },
    { field: 'body', control: 'textarea', label: 'Line under the title' },
    { field: 'linkLabel', control: 'text', label: 'Link', help: 'Empty hides it.' },
    { ...linkField('linkHref', 'Link opens'), source: 'settings' },
  ],
})

export type ProjectsIntroContent = z.infer<typeof content>
export type ProjectsIntroSettings = z.infer<typeof settings>
