import type { z } from 'zod'
import type { FormField } from './define-block'
import { withSchemaRules } from './form-rules'

/**
 * A repeatable entity — a job, a case study, an award. Collections exist for
 * rows that outlive the block rendering them: the same experience list can feed
 * a timeline, a CV export and a structured-data payload.
 *
 * The split mirrors blocks: `data` is non-localized (dates, stack, media),
 * `content` is what a translator edits.
 */
export interface CollectionDefinition<
  DataSchema extends z.ZodType = z.ZodType,
  ContentSchema extends z.ZodType = z.ZodType,
> {
  key: string
  label: string
  description: string
  data: DataSchema
  content: ContentSchema
  defaults: { data: z.infer<DataSchema>; content: z.infer<ContentSchema> }
  /** Path within `content` used as the row title in listings. */
  titleField: string
  form: FormField[]
  /**
   * Which fields a card made from a row shows, when a reference points at it
   * (`reference-fields.ts` in the CMS): a line under the title, where it leads
   * and its picture. Paths into the row's data or content. Where it leads may
   * name several, the first that holds something winning; a `page` field's
   * slug becomes that page's address.
   */
  card?: { text?: string; href?: string | readonly string[]; image?: string }
  /**
   * Paths of `data` the schema keeps that the form leaves out on purpose, each
   * with the reason, as a block's `unedited`: a retired field kept so saved rows
   * and older versions stay valid.
   */
  unedited?: Record<string, string>
}

export type CollectionDefinitionInput<
  DataSchema extends z.ZodType,
  ContentSchema extends z.ZodType,
> = Omit<CollectionDefinition<DataSchema, ContentSchema>, 'description'> &
  Partial<Pick<CollectionDefinition<DataSchema, ContentSchema>, 'description'>>

export function defineCollection<DataSchema extends z.ZodType, ContentSchema extends z.ZodType>(
  definition: CollectionDefinitionInput<DataSchema, ContentSchema>,
): CollectionDefinition<DataSchema, ContentSchema> {
  return { description: '', ...definition }
}

export interface SerializedCollectionDefinition {
  key: string
  label: string
  description: string
  titleField: string
  form: FormField[]
  defaults: { data: unknown; content: unknown }
}

export function serializeCollectionDefinition(
  definition: CollectionDefinition,
): SerializedCollectionDefinition {
  const { key, label, description, titleField, defaults } = definition
  const form = withSchemaRules(definition.form, { content: definition.content, data: definition.data })
  return { key, label, description, titleField, form, defaults }
}
