import { z } from 'zod'
import { defineBlock } from '../define-block'
import { linkField, linkTarget, optionalPicture } from './shared'

/**
 * The band that opens the work (deleted in 60c3e69, back in S33): a large title, a line, a
 * picture of the work standing out of the page, and a link to all of it. On a page whose first
 * section it is, its title is the H1.
 */
const content = z.object({
  title: z.string().min(1).max(120),
  body: z.string().max(400),
  imageAlt: z.string().max(200),
  linkLabel: z.string().max(60),
})

const settings = z.object({
  image: optionalPicture.default(''),
  linkHref: linkTarget.default('/work'),
})

export const projectsIntroBlock = defineBlock({
  type: 'projects_intro',
  label: 'Work intro',
  tier: 1,
  singleton: false,
  description: 'A large title, a line, a picture of the work and a link to all of it.',
  content,
  settings,
  defaults: {
    content: { title: 'Selected work.', body: '', imageAlt: '', linkLabel: 'All work' },
    settings: { image: '', linkHref: '/work' },
  },
  form: [
    { field: 'title', control: 'text', label: 'Title' },
    { field: 'body', control: 'textarea', label: 'Line under the title' },
    { field: 'image', control: 'media', label: 'Picture', source: 'settings', localized: false },
    { field: 'imageAlt', control: 'text', label: 'What the picture shows (alt text)', help: 'Empty marks it decorative.' },
    { field: 'linkLabel', control: 'text', label: 'Link', help: 'Empty hides it.' },
    { ...linkField('linkHref', 'Link opens'), source: 'settings' },
  ],
})

export type ProjectsIntroContent = z.infer<typeof content>
export type ProjectsIntroSettings = z.infer<typeof settings>
