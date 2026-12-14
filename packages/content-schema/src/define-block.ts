import type { z } from 'zod'
import { hiddenInRow, withSchemaRules } from './form-rules'
import { getAtPath, setAtPath } from './paths'

/**
 * How much of a section the CMS actually owns.
 *
 * 1 — content block: every prop comes from the CMS.
 * 2 — app widget: the CMS owns order, visibility, copy and media; the
 *     interactive internals stay in code (a map, a data grid, a faceted search).
 * 3 — chrome: not a block at all. Lives in `settings` (theme, nav indicator
 *     style, SEO).
 */
export type BlockTier = 1 | 2 | 3

export type FormControl =
  | 'text'
  | 'textarea'
  /** Inline rich text: bold, italic, links and line breaks, stored as a small allowlisted markup (`rich-text.ts`). */
  | 'richText'
  | 'number'
  | 'boolean'
  | 'select'
  | 'media'
  /** Several library files, each with its own alt text and caption per language. */
  | 'gallery'
  /** A label and where it goes: `{ label, href }`, the href checked by `linkTarget`. */
  | 'link'
  /** A calendar date, `YYYY-MM-DD`. */
  | 'date'
  /** A colour as `#rrggbb`. */
  | 'color'
  /** Lower-case words joined by hyphens, as an address or an id uses them. */
  | 'slug'
  /** Several short words: free text, or picked from `options`. */
  | 'tags'
  /** A post, a page or a collection row, stored by id and resolved at publish (`reference-fields.ts`). */
  | 'reference'
  | 'repeater'
  | 'group'
  | 'collection'
  /** A page in this site, chosen from the ones that exist. */
  | 'page'

/** What a media field holds. Every file is one of these three. */
export type MediaAccept = 'image' | 'video' | 'document'

/** What a reference field may point at. `entry` takes the collection it reads from in `collection`. */
export type ReferenceKind = 'page' | 'post' | 'entry'

/**
 * Shows a field only while another field has a given value. `field` names a
 * sibling: a field at the same level, in the same row of a list, and in the same
 * place (content or settings) unless `source` says otherwise.
 */
export interface FieldCondition {
  field: string
  /** One value, or any of several. */
  is: string | boolean | number | readonly (string | boolean | number)[]
  source?: 'content' | 'settings' | 'data'
}

/**
 * Declarative description of one editor control. The admin renders forms from
 * these descriptors, so a new block type ships without hand-written UI.
 */
export interface FormField {
  /** Dot path inside `content` (or `settings`, see `source`). */
  field: string
  label: string
  control: FormControl
  source?: 'content' | 'settings' | 'data'
  /**
   * Whether this value differs per language. Defaults to true.
   *
   * A number, a URL, a proficiency level or a product name is the same in every
   * locale, and duplicating it into each translation means it drifts. Fields
   * marked `localized: false` are edited only in the source locale; other
   * locales inherit them through the merge, so changing one updates all.
   */
  localized?: boolean
  help?: string
  placeholder?: string
  /** `select` and `tags`: the choices. A `tags` field without them takes any words. */
  options?: { value: string; label: string }[]
  /** `group` and `repeater` children. */
  fields?: FormField[]
  /** `repeater` only — path within a row used as its collapsed title. */
  itemLabel?: string
  /**
   * `repeater`, `gallery` and `tags`: the fewest and most items. `number`: the
   * lowest and highest value. Read from the Zod schema where it states them.
   */
  min?: number
  max?: number
  /** `number` only: the step between values; 1 for a whole number. */
  step?: number
  /** Whether the field must be filled. Read from the Zod schema where it says so. */
  required?: boolean
  /** The most characters a text field takes, counted as a reader sees them. Read from the Zod schema. */
  maxLength?: number
  /** `media`: what kind of file it holds. Unset lists images and documents, as before. */
  accept?: MediaAccept
  /** `collection`: the collection this block pulls its rows from. `reference` to an `entry`: the one it picks from. */
  collection?: string
  /** `reference` only: what it may point at. */
  to?: ReferenceKind[]
  /** `slug` only: a sibling text field it can be made from. */
  from?: string
  /** Shown only while another field has a given value. */
  when?: FieldCondition
  /** `half` sets two such fields side by side on a wide screen. */
  width?: 'half'
}

export interface BlockDefinition<
  ContentSchema extends z.ZodType = z.ZodType,
  SettingsSchema extends z.ZodType = z.ZodType,
> {
  type: string
  label: string
  tier: BlockTier
  description: string
  /**
   * Which heading this sits under in the admin's section picker.
   *
   * One flat list was right for the site's own two dozen sections. It stops
   * being right at eighty, which is where the imported kit takes it — a picker
   * you have to read end to end is a picker nobody reads.
   */
  group?: string
  /** A singleton block may appear at most once per page (hero, footer). */
  singleton: boolean
  /** Localized copy — one row per locale in `block_translations`. */
  content: ContentSchema
  /** Non-localized configuration — a single JSONB column on `blocks`. */
  settings: SettingsSchema
  defaults: {
    content: z.infer<ContentSchema>
    settings: z.infer<SettingsSchema>
  }
  form: FormField[]
  /**
   * Paths the schema keeps that the form leaves out on purpose, each with the
   * reason: a size publish copies from the library, a retired field kept so
   * saved content stays valid. A schema test holds every other path to the form.
   */
  unedited?: Record<string, string>
}

export type BlockDefinitionInput<
  ContentSchema extends z.ZodType,
  SettingsSchema extends z.ZodType,
> = Omit<BlockDefinition<ContentSchema, SettingsSchema>, 'singleton' | 'description'> &
  Partial<Pick<BlockDefinition<ContentSchema, SettingsSchema>, 'singleton' | 'description'>>

/** Sections that come from this site's own design, not from an import. */
export const HOUSE_GROUP = 'This site'

export function defineBlock<ContentSchema extends z.ZodType, SettingsSchema extends z.ZodType>(
  definition: BlockDefinitionInput<ContentSchema, SettingsSchema>,
): BlockDefinition<ContentSchema, SettingsSchema> {
  return { singleton: false, description: '', ...definition }
}

/**
 * The JSON-safe half of a definition, served by `GET /api/admin/schema`.
 *
 * Zod schemas stay on the server — the admin needs the form descriptor and the
 * defaults, and validation happens where it can be trusted.
 */
export interface SerializedBlockDefinition {
  type: string
  label: string
  tier: BlockTier
  description: string
  group: string
  singleton: boolean
  form: FormField[]
  defaults: { content: unknown; settings: unknown }
}

/**
 * Kinds whose value reads the same in every language unless a field says
 * otherwise: a date, a colour, an address part, a pointer to another item.
 * Every older kind keeps its old default, true, so no stored translation
 * changes meaning.
 */
const SAME_IN_EVERY_LANGUAGE: ReadonlySet<FormControl> = new Set(['date', 'color', 'slug', 'reference'])

/** Whether a field's value differs per language. */
export function isLocalizedField(field: FormField): boolean {
  return field.localized ?? !SAME_IN_EVERY_LANGUAGE.has(field.control)
}

/**
 * Every leaf path a translator owns, expanded over the actual content so that
 * repeater rows are addressed individually.
 */
function localizedLeafPaths(fields: FormField[], content: unknown, prefix = ''): string[] {
  const paths: string[] = []

  for (const field of fields) {
    if ((field.source ?? 'content') !== 'content') continue
    if (!isLocalizedField(field)) continue
    if (hiddenInRow(field, prefix ? getAtPath(content, prefix) : content)) continue

    const path = prefix ? `${prefix}.${field.field}` : field.field

    if (field.control === 'group') {
      paths.push(...localizedLeafPaths(field.fields ?? [], content, path))
      continue
    }

    if (field.control === 'repeater') {
      const rows = getAtPath(content, path)
      if (!Array.isArray(rows)) continue
      rows.forEach((_row, index) => {
        paths.push(...localizedLeafPaths(field.fields ?? [], content, `${path}.${index}`))
      })
      continue
    }

    // A link's words are the translator's; where it goes is the same page in
    // every language, kept once on the source.
    if (field.control === 'link') {
      paths.push(`${path}.label`)
      continue
    }

    // A gallery's files are shared; what each shows is said per language.
    if (field.control === 'gallery') {
      const items = getAtPath(content, path)
      if (!Array.isArray(items)) continue
      items.forEach((_item, index) => paths.push(`${path}.${index}.alt`, `${path}.${index}.caption`))
      continue
    }

    paths.push(path)
  }

  return paths
}

/**
 * The part of `content` a translator owns: everything except the fields marked
 * `localized: false`. Storing only this keeps a number, a URL or a product name
 * in one place — the source locale — instead of copying it into every language,
 * where it would quietly drift.
 */
export function pickLocalized(fields: FormField[], content: unknown): unknown {
  let result: unknown = {}
  for (const path of localizedLeafPaths(fields, content)) {
    const value = getAtPath(content, path)
    if (value !== undefined) result = setAtPath(result, path, value)
  }
  return result
}

export function serializeBlockDefinition(definition: BlockDefinition): SerializedBlockDefinition {
  const { type, label, tier, description, group, singleton, defaults } = definition
  const form = withSchemaRules(definition.form, { content: definition.content, settings: definition.settings })
  return { type, label, tier, description, group: group ?? HOUSE_GROUP, singleton, form, defaults }
}
