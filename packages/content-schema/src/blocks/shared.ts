import { z } from 'zod'
import type { FormField } from '../define-block'
import { isLinkTarget, LINK_TARGET_MESSAGE, SITE_PATH } from '../link-target'

export { isLinkTarget, LINK_TARGET_MESSAGE, SITE_PATH }

const MEDIA_REF = /^media:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
/** What publish turns a library reference into: Blob's address, or the local setup's. */
const WEB_ADDRESS = /^https?:\/\/[^\\\s]+$/i

/** A picture a block shows: a library image, before or after publish resolves it, or a file in the site's own folder. */
export const isPicture = (value: string): boolean => MEDIA_REF.test(value) || WEB_ADDRESS.test(value) || SITE_PATH.test(value)

/** A media field that may be left empty. */
export const optionalPicture = z
  .string()
  .max(300)
  .refine((value) => value === '' || isPicture(value), 'A library image, or a file in the site\'s own folder: a path that starts with /.')

export const linkTarget = z.string().max(300).refine(isLinkTarget, { message: LINK_TARGET_MESSAGE })

/**
 * How an inline run of text is painted. Two tones, and only two: the tone the
 * paragraph is set in, and the accent. A third — a brighter white — used to sit
 * between them, which meant a sentence could carry three greys and read as an
 * accident rather than a decision.
 *
 * Both retired values map onto `main`: `none` already was the paragraph's tone,
 * and `bright` differed from it only by opacity. Published content and drafts
 * still hold the old strings, so they are accepted and normalised on the way in
 * rather than rejected — a reader should never meet a validation error because
 * an enum was narrowed under them.
 */
const RETIRED: Record<string, string> = { none: 'main', bright: 'main', crimson: 'highlight' }

export const accent = z.preprocess(
  (value) => (typeof value === 'string' && value in RETIRED ? RETIRED[value] : value),
  z.enum(['main', 'highlight']),
)

/**
 * A paragraph as accented runs. Runs are joined with a space, except one that
 * opens with punctuation — so a trailing "." or "," attaches to the word before
 * it without the editor having to think about whitespace.
 */
export const segments = (max = 8) =>
  z.array(z.object({ text: z.string().min(1), accent })).min(1).max(max)

export const ACCENT_OPTIONS: { value: string; label: string }[] = [
  { value: 'main', label: 'Main' },
  { value: 'highlight', label: 'Highlighted' },
]

/** The repeater children every accented-text field uses. */
export const SEGMENT_FIELDS: FormField[] = [
  { field: 'text', control: 'text', label: 'Text' },
  { field: 'accent', control: 'select', label: 'Emphasis', options: ACCENT_OPTIONS },
]

/** Header fields shared by most sections. */
export const sectionHeader = z.object({
  sectionLabel: z.string().max(60),
  title: z.string().min(1).max(120),
  description: z.string().max(400),
})

/** Only the Lab's index still draws the words above its heading. */
export const EYEBROW_FIELD: FormField = { field: 'sectionLabel', control: 'text', label: 'Eyebrow' }

/** For every other section that has one saved. */
export const EYEBROW_UNEDITED = {
  sectionLabel: 'Not drawn: the title says what the section is. Kept so saved content stays valid.',
}

export const SECTION_HEADER_FIELDS: FormField[] = [
  { field: 'title', control: 'text', label: 'Title' },
  { field: 'description', control: 'textarea', label: 'Description' },
]

/**
 * Shared animation-variant vocabularies.
 *
 * Each block that offers an effect picks from one of these enums rather than
 * defining its own, so "spotlight" or "scramble" means the same thing (and is
 * rendered by the same shared component under `src/components/ui/effects/`)
 * everywhere it appears. All of these are `settings`, never `content` — a
 * choice of visual treatment isn't copy, so it never differs per locale.
 */

export const TEXT_REVEAL_OPTIONS: { value: string; label: string }[] = [
  { value: 'none', label: 'None' },
  { value: 'scramble', label: 'Scramble' },
  { value: 'decrypt', label: 'Decrypt' },
  { value: 'glitch', label: 'Glitch' },
]
export const textReveal = z.enum(['none', 'scramble', 'decrypt', 'glitch'])

export const GALLERY_STYLE_OPTIONS: { value: string; label: string }[] = [
  { value: 'grid', label: 'Grid' },
  { value: 'circular', label: 'Circular' },
  { value: 'dome', label: 'Dome' },
  { value: 'card-swap', label: 'Card swap' },
]
export const galleryStyle = z.enum(['grid', 'circular', 'dome', 'card-swap'])


/**
 * The head of the sections S33 brought back (comp B): a title and the line under it, both
 * optional, and no eyebrow, since the heading says what the section is. An empty title draws no
 * heading, for a section that sits under the one before it.
 */
export const blockHead = z.object({
  title: z.string().max(120),
  intro: z.string().max(400),
})

export const BLOCK_HEAD_FIELDS: FormField[] = [
  { field: 'title', control: 'text', label: 'Title', help: 'Empty draws no heading.' },
  { field: 'intro', control: 'textarea', label: 'Line under the title' },
]

/** A link an editor types, as a field the same in every language. */
export const linkField = (field: string, label: string, help?: string): FormField => ({
  field,
  control: 'text',
  label,
  localized: false,
  placeholder: '/contact',
  help: help ?? 'A path on this site such as /work, an anchor such as #faq, or an https:// address. Empty means no link.',
})
