import { z } from 'zod'
import { defineBlock, type FormField } from '../../define-block'

/**
 * The imported portfolio sections, one block type each.
 *
 * They arrived with their copy baked in, reachable only through the
 * `portfolio_section` block, which can place them but cannot edit a word. This
 * is the other half: each section promoted to an ordinary tier-1 block with its
 * own schema, its own form, and its own defaults — so creating one gives the
 * editor the section already filled in, to rewrite rather than to invent.
 *
 * The components keep the same defaults in code (`DEFAULTS` next to each), so a
 * field left empty falls back rather than rendering a gap.
 */
export const KIT_GROUP = 'Portfolio kit'

/**
 * The title nearly every one of these sections opens with, its middle clause
 * in a field of its own: the kit painted that part in the accent. An editor
 * who wants a plain heading leaves the accent and tail empty.
 */
const kitTitle = {
  title: z.string().max(160),
  titleAccent: z.string().max(90),
  titleTail: z.string().max(60),
}

/** Opened by a number and a label, which nothing draws any more. */
export const kitHead = z.object({ headNumber: z.string().max(4), headLabel: z.string().max(60), ...kitTitle })

/** Opened by a glyph and a label, which nothing draws any more. */
export const kitGlyphHead = z.object({ headGlyph: z.string().max(4), headLabel: z.string().max(80), ...kitTitle })

export const KIT_HEAD_UNEDITED = 'Not drawn since the kit got the site’s own design (S30). Kept so saved content stays valid.'

export const KIT_TITLE_FIELDS: FormField[] = [
  { field: 'title', control: 'text', label: 'Title' },
  { field: 'titleAccent', control: 'text', label: 'Title, second part' },
  { field: 'titleTail', control: 'text', label: 'Title, third part', placeholder: '.', help: 'The three parts read as one line.' },
]

/** The one setting every kit section has saved. The sections follow the site's theme, so nothing reads it. */
const kitSettings = z.object({
  accent: z
    .string()
    .regex(/^(#[0-9a-fA-F]{6})?$/, 'Leave empty for the site accent, or give a six-digit hex')
    .default(''),
})

const KIT_DEFAULT_SETTINGS = { accent: '' }

interface KitBlockInput<ContentSchema extends z.ZodType> {
  type: string
  label: string
  description: string
  content: ContentSchema
  defaults: z.infer<ContentSchema>
  form: FormField[]
  unedited: Record<string, string>
}

/** A kit section as a block: tier 1, repeatable, and filed under one picker heading. */
export function defineKitBlock<ContentSchema extends z.ZodType>(definition: KitBlockInput<ContentSchema>) {
  return defineBlock({
    type: definition.type,
    label: definition.label,
    description: definition.description,
    tier: 1,
    group: KIT_GROUP,
    singleton: false,
    content: definition.content,
    settings: kitSettings,
    defaults: { content: definition.defaults, settings: KIT_DEFAULT_SETTINGS },
    unedited: { ...definition.unedited, accent: 'The section follows the site’s theme. Kept so saved settings stay valid.' },
    form: definition.form,
  })
}
