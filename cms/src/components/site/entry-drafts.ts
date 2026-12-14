import { mergeLocale, type FormField, type Locale, type SerializedCollectionDefinition } from '@norav/content-schema'
import { dirtyTranslations, type DirtyMark } from '@/lib/page-drafts'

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
  /** Per language, the fields copied from the source and not edited since: the translation is still behind. */
  copied?: Partial<Record<Locale, string[]>>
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

/** The body of a row's save: its own fields and every dirty language. */
export function entryPatch(draft: EntryDraft, mark: DirtyMark | undefined, form: FormField[], sourceLocale: Locale) {
  return {
    version: draft.version,
    isVisible: draft.isVisible,
    slug: draft.slug,
    data: draft.data,
    translations: dirtyTranslations(draft.content, mark, form, sourceLocale, draft.copied),
  }
}

/** The row as the server now holds it after a save, so its stale marks are right without a reload. */
export function withSavedEntry(
  entry: CollectionEntry,
  saved: { version: number; slug: string; isVisible: boolean; data: Record<string, unknown> },
  translations: { locale: Locale; content: unknown }[],
  statuses: Record<string, string> | undefined,
): CollectionEntry {
  const next = { ...entry.translations }
  for (const { locale, content } of translations) {
    next[locale] = { data: content as Record<string, unknown>, status: 'ready' }
  }
  for (const [locale, status] of Object.entries(statuses ?? {})) {
    const existing = next[locale]
    if (existing) next[locale] = { ...existing, status }
  }
  return {
    ...entry,
    version: saved.version,
    slug: saved.slug,
    is_visible: saved.isVisible,
    data: saved.data,
    translations: next,
  }
}
