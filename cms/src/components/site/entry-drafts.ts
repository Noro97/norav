import { mergeLocale, type Locale, type SerializedCollectionDefinition } from '@norav/content-schema'

/** A collection row as `GET /api/admin/entries` returns it. */
export interface CollectionEntry {
  id: string
  slug: string
  is_visible: boolean
  data: Record<string, unknown>
  version: number
  translations: Record<string, { data: Record<string, unknown>; status: string }>
}

export interface EntryDraft {
  version: number
  isVisible: boolean
  slug: string
  data: Record<string, unknown>
  content: Record<Locale, Record<string, unknown>>
}

export function buildEntryDrafts(
  entries: CollectionEntry[],
  definition: SerializedCollectionDefinition,
  locales: readonly Locale[],
  sourceLocale: Locale,
): Record<string, EntryDraft> {
  const drafts: Record<string, EntryDraft> = {}
  for (const entry of entries) {
    const fallback = (definition.defaults.content ?? {}) as Record<string, unknown>
    const source = entry.translations[sourceLocale]?.data ?? fallback
    const content = {} as Record<Locale, Record<string, unknown>>
    for (const locale of locales) {
      content[locale] =
        locale === sourceLocale ? source : (mergeLocale(source, entry.translations[locale]?.data) as Record<string, unknown>)
    }
    drafts[entry.id] = {
      version: entry.version,
      isVisible: entry.is_visible,
      slug: entry.slug,
      data: { ...(definition.defaults.data as object), ...entry.data },
      content,
    }
  }
  return drafts
}
