import { z } from 'zod'
import { isLinkTarget, isPicture, LINK_TARGET_MESSAGE, linkTarget } from './blocks/shared'
import type { ReferenceKind } from './define-block'
import { parseRichText, richTextToPlain } from './rich-text'

/**
 * The Zod side of the field kinds a block can declare (`FormControl`). Each
 * helper returns the schema a field of that kind validates against; the admin
 * reads `required`, `maxLength`, `min` and `max` from it (`form-rules.ts`), so
 * a limit is stated once.
 */

export interface StatedRules {
  required?: boolean
  maxLength?: number
  min?: number
  max?: number
}

/**
 * Rules a schema can't state in Zod's own terms: a rich-text limit counts the
 * words a reader sees, not the markup around them. `form-rules.ts` reads this
 * before it reads the schema.
 */
export const STATED_RULES = new WeakMap<z.ZodType, StatedRules>()

const stating = <T extends z.ZodType>(schema: T, rules: StatedRules): T => {
  STATED_RULES.set(schema, rules)
  return schema
}

/** How much longer than its words stored rich text may be: room for the markup, and a hard cap. */
const MARKUP_ALLOWANCE = 4

/** Inline rich text (`rich-text.ts`): the allowlist, the link rule on every href, and a limit on the words. */
export function richText({ max, required = false }: { max: number; required?: boolean }) {
  const schema = z
    .string()
    .max(max * MARKUP_ALLOWANCE)
    .superRefine((value, context) => {
      const parsed = parseRichText(value)
      for (const problem of parsed.problems) context.addIssue({ code: 'custom', message: problem })
      for (const href of parsed.hrefs) {
        if (href === '' || !isLinkTarget(href)) {
          context.addIssue({ code: 'custom', message: `A link goes nowhere useful (“${href}”). ${LINK_TARGET_MESSAGE}.` })
        }
      }
      const words = richTextToPlain(value)
      if (required && words.trim() === '') context.addIssue({ code: 'custom', message: 'Write something here.' })
      if (words.length > max) {
        context.addIssue({ code: 'custom', message: `Keep it to ${max} characters; it has ${words.length}.` })
      }
    })
  return stating(schema, { required, maxLength: max })
}

/**
 * A link as words and where they go. Both or neither: words that lead nowhere
 * and an address with no words are each half a link.
 */
export function linkValue({ required = false, maxLabel = 60 }: { required?: boolean; maxLabel?: number } = {}) {
  const schema = z
    .object({ label: z.string().max(maxLabel), href: linkTarget })
    .superRefine((value, context) => {
      const label = value.label.trim()
      if (required && !label && !value.href) {
        context.addIssue({ code: 'custom', path: ['label'], message: 'Give the link its words and where it goes.' })
        return
      }
      if (label && !value.href) context.addIssue({ code: 'custom', path: ['href'], message: 'Say where it goes.' })
      if (value.href && !label) context.addIssue({ code: 'custom', path: ['label'], message: 'Give it words.' })
    })
  return stating(schema, { required })
}

export type LinkValue = { label: string; href: string }

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/
const isRealDate = (value: string): boolean => {
  if (!ISO_DATE.test(value)) return false
  const date = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value)
}

/** A calendar date, `YYYY-MM-DD`, with no time or zone. Empty unless required. */
export function isoDate({ required = false }: { required?: boolean } = {}) {
  const schema = z.string().refine((value) => (value === '' ? !required : isRealDate(value)), {
    message: required ? 'Choose a date.' : 'A date such as 2026-12-14, or empty.',
  })
  return stating(schema, { required })
}

export const HEX_COLOR = /^#[0-9a-f]{6}$/i

/** A colour as `#rrggbb`. Empty unless required. */
export function hexColor({ required = false }: { required?: boolean } = {}) {
  const schema = z.string().refine((value) => (value === '' ? !required : HEX_COLOR.test(value)), {
    message: 'A colour such as #ff6a4d.',
  })
  return stating(schema, { required })
}

export const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

/** Turns words into a slug: `Proof App, 2024` → `proof-app-2024`. Letters outside a–z go. */
export function slugify(words: string): string {
  return words
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64)
    .replace(/-+$/, '')
}

/** Lower-case words joined by hyphens. Empty unless required. */
export function slugValue({ required = false, max = 64 }: { required?: boolean; max?: number } = {}) {
  const schema = z
    .string()
    .max(max)
    .refine((value) => (value === '' ? !required : SLUG.test(value)), {
      message: 'Lower-case letters and digits, joined by single hyphens, such as proof-app.',
    })
  return stating(schema, { required, maxLength: max })
}

/** Several short words. With `options`, only those; each at most once. */
export function tagList({
  max = 12,
  maxLength = 40,
  options,
}: {
  max?: number
  maxLength?: number
  options?: readonly string[]
} = {}) {
  const tag = options ? z.string().refine((value) => options.includes(value), 'Not one of the choices.') : z.string().trim().min(1).max(maxLength)
  return z
    .array(tag)
    .max(max)
    .refine((tags) => new Set(tags).size === tags.length, 'Each word once.')
}

/** `page:<id>`, `post:<id>` or `entry:<id>`: what a reference field stores. */
export const REFERENCE = /^(page|post|entry):([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i

export function parseReference(value: unknown): { kind: ReferenceKind; id: string } | null {
  if (typeof value !== 'string') return null
  const match = REFERENCE.exec(value)
  return match ? { kind: match[1]!.toLowerCase() as ReferenceKind, id: match[2]!.toLowerCase() } : null
}

/**
 * What publish turns a reference into, for the language being published: the
 * item's title, a line, where it lives and its picture. The site reads this
 * and never the id.
 */
export const resolvedReference = z.object({
  ref: z.string().regex(REFERENCE),
  kind: z.enum(['page', 'post', 'entry']),
  title: z.string(),
  text: z.string(),
  href: z.string(),
  image: z.string(),
})

export type ResolvedReference = z.infer<typeof resolvedReference>

export const isResolvedReference = (value: unknown): value is ResolvedReference =>
  resolvedReference.safeParse(value).success

/**
 * A pointer to a post, a page or a collection row. Stored as `kind:id`;
 * a published snapshot holds the resolved item instead, and a restore checks
 * that shape, so both pass.
 */
export function referenceTo(kinds: readonly ReferenceKind[], { required = false }: { required?: boolean } = {}) {
  const stored = z.string().refine(
    (value) => {
      if (value === '') return !required
      const reference = parseReference(value)
      return reference !== null && kinds.includes(reference.kind)
    },
    { message: required ? `Choose a ${kinds.join(' or ')}.` : `A ${kinds.join(' or ')} chosen from the list, or nothing.` },
  )
  // A card already made says which kind it is by its id, and that kind must be one the field takes.
  const made = resolvedReference.refine((value) => kinds.some((kind) => parseReference(value.ref)?.kind === kind), {
    message: `A ${kinds.join(' or ')} chosen from the list, or nothing.`,
  })
  return stating(z.union([stored, made]), { required })
}

/** One gallery item: the file, shared by every language, and what it shows, said in each. */
export const galleryItem = z.object({
  image: z.string().min(1, 'Choose a picture.').max(300).refine(isPicture, "A library image, or a file in the site's own folder."),
  alt: z.string().trim().min(1, 'Say what the picture shows, for anyone who cannot see it.').max(200),
  caption: z.string().max(160),
})

export type GalleryItem = z.infer<typeof galleryItem>

/** Several library pictures, each with its own alt text and caption per language. */
export function galleryItems({ min = 1, max = 12 }: { min?: number; max?: number } = {}) {
  return z.array(galleryItem).min(min).max(max)
}
