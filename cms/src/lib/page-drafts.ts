import { mergeLocale, type Locale, type SerializedBlockDefinition } from '@norav/content-schema'

export { toFormErrors } from './form-errors'

/** A section as `GET /api/admin/pages/<slug>` returns it. */
export interface EditorBlock {
  id: string
  type: string
  anchor_id: string | null
  is_visible: boolean
  settings: Record<string, unknown>
  version: number
  translations: Record<string, { content: Record<string, unknown>; status: string }>
}

/** What the form holds for one section, in every language. */
export interface Draft {
  version: number
  isVisible: boolean
  settings: Record<string, unknown>
  content: Record<Locale, Record<string, unknown>>
}

export function buildDrafts(
  blocks: EditorBlock[],
  definitionsByType: Map<string, SerializedBlockDefinition>,
  locales: readonly Locale[],
  sourceLocale: Locale,
): Record<string, Draft> {
  const drafts: Record<string, Draft> = {}

  for (const block of blocks) {
    const definition = definitionsByType.get(block.type)
    const fallback = (definition?.defaults.content ?? {}) as Record<string, unknown>
    const source = block.translations[sourceLocale]?.content ?? fallback
    const content = {} as Record<Locale, Record<string, unknown>>

    for (const locale of locales) {
      // The editor works on the resolved document — the translation overlaid on
      // its source — so inherited values are visible (read-only) instead of
      // showing as blanks. `pickLocalized` strips them again on save.
      content[locale] =
        locale === sourceLocale
          ? source
          : (mergeLocale(source, block.translations[locale]?.content) as Record<string, unknown>)
    }

    drafts[block.id] = {
      version: block.version,
      isVisible: block.is_visible,
      settings: { ...(definition?.defaults.settings as object), ...block.settings },
      content,
    }
  }

  return drafts
}
