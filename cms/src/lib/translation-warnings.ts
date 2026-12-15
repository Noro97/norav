import {
  getAtPath,
  getBlockDefinition,
  getCollectionDefinition,
  hiddenInRow,
  isLocalizedField,
  LOCALES,
  setAtPath,
  SOURCE_LOCALE,
  type FormField,
  type Locale,
} from '@norav/content-schema'
import { query } from './db'
import { ROOT_SLUG } from './pages'
import { isServedIn } from './served-pages'
import { translationDrift } from './translation-drift'

/**
 * What the publish dialog says about translations before a publish: where a
 * language is behind English. Warnings only. A section in English on the
 * Russian site is a choice the owner may have made, so none of these blocks a
 * publish.
 *
 * Three signals, merged into one line per section and language:
 * - **stale:** English was saved after this translation, which the editor
 *   marks with a dot;
 * - **untranslated:** fields with English words and no translation, which the
 *   site fills with the English;
 * - **drifted:** places English changed since the live version while the
 *   translation stayed as it was (`translation-drift.ts`).
 */

export type WarningArea = { kind: 'page'; slug: string } | { kind: 'collection'; key: string }

export interface TranslationWarning {
  /** The language and the unit, `ru|block:<id>`: one warning each. */
  id: string
  locale: Locale
  /** Where it is fixed: a page, or a collection. Posts are the collection `posts`. */
  area: WarningArea
  /** The area as the dialog heads it: `/work`, `Experience`. */
  heading: string
  /** The section's name, the row's slug, or "Search listing". */
  label: string
  stale: boolean
  untranslated: number
  drifted: number
}

interface TranslationRow {
  content?: unknown
  data?: unknown
  status?: string
}

export const SEARCH_LISTING = 'Search listing'
/** The words of a page's search listing; its picture is the same in every language. */
export const SEO_FIELDS = ['title', 'description', 'ogImageAlt'] as const

/** A search listing's words, the part a translator owns. */
export function seoCopy(seo: Record<string, unknown> | undefined): Record<string, unknown> {
  return Object.fromEntries(SEO_FIELDS.map((field) => [field, seo?.[field]]))
}
const ADDRESS = /^(https?:|mailto:|tel:|\/|#)/
const IDENTIFIER = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const WORD = /\p{L}{2,}/u

/** A string a translator would translate: words, not an address, an id or a number. */
function isWords(value: string): boolean {
  const text = value.trim()
  return WORD.test(text) && !ADDRESS.test(text) && !IDENTIFIER.test(text)
}

/** Every string leaf with its dot path, the form `getAtPath` reads. */
function leaves(value: unknown, path = ''): [string, string][] {
  if (typeof value === 'string') return [[path, value]]
  if (Array.isArray(value)) return value.flatMap((item, index) => leaves(item, path ? `${path}.${index}` : `${index}`))
  if (value && typeof value === 'object') {
    return Object.entries(value).flatMap(([key, item]) => leaves(item, path ? `${path}.${key}` : key))
  }
  return []
}

/**
 * The copy in `content`: the text, textarea and rich text fields a translator
 * owns, a link's words and a gallery's alt text and captions. A select's
 * value, a number or a file is the same in every language, even when it reads
 * like a word (`highlight`).
 */
export function copyOf(fields: FormField[], content: unknown, prefix = ''): unknown {
  let copy: unknown = {}
  for (const field of fields) {
    if ((field.source ?? 'content') !== 'content' || !isLocalizedField(field)) continue
    if (hiddenInRow(field, prefix ? getAtPath(content, prefix) : content)) continue
    const path = prefix ? `${prefix}.${field.field}` : field.field
    if (field.control === 'group') {
      copy = merge(copy, copyOf(field.fields ?? [], content, path))
    } else if (field.control === 'repeater') {
      const rows = getAtPath(content, path)
      if (!Array.isArray(rows)) continue
      rows.forEach((_row, index) => {
        copy = merge(copy, copyOf(field.fields ?? [], content, `${path}.${index}`))
      })
    } else if (field.control === 'text' || field.control === 'textarea' || field.control === 'richText') {
      const value = getAtPath(content, path)
      if (typeof value === 'string') copy = setAtPath(copy, path, value)
    } else if (field.control === 'link') {
      const label = getAtPath(content, `${path}.label`)
      if (typeof label === 'string') copy = setAtPath(copy, `${path}.label`, label)
    } else if (field.control === 'gallery') {
      const items = getAtPath(content, path)
      if (!Array.isArray(items)) continue
      items.forEach((_item, index) => {
        for (const key of ['alt', 'caption']) {
          const value = getAtPath(content, `${path}.${index}.${key}`)
          if (typeof value === 'string') copy = setAtPath(copy, `${path}.${index}.${key}`, value)
        }
      })
    }
  }
  return copy
}

function merge(target: unknown, extra: unknown): unknown {
  return leaves(extra).reduce((result, [path, value]) => setAtPath(result, path, value), target)
}

/** How many of English's fields hold words a translator would translate. */
export function wordedFields(source: unknown): number {
  return leaves(source).filter(([, english]) => isWords(english)).length
}

/** How many of English's worded fields the translation leaves empty. */
export function untranslatedFields(source: unknown, translation: unknown): number {
  return leaves(source).filter(([path, english]) => {
    if (!isWords(english)) return false
    const translated = getAtPath(translation, path)
    return typeof translated !== 'string' || translated.trim() === ''
  }).length
}

function areaOfKey(key: string, page: string): WarningArea {
  if (key.startsWith('entry:')) return { kind: 'collection', key: key.split(':')[1] ?? '' }
  return { kind: 'page', slug: page }
}

/**
 * Every translation warning for the drafts as they are now, against `live`,
 * the payload on the site. `next` is the publication the drafts would make.
 */
export async function translationWarnings(live: unknown, next: unknown): Promise<TranslationWarning[]> {
  const targets = LOCALES.filter((locale) => locale !== SOURCE_LOCALE)
  const found = new Map<string, TranslationWarning>()
  const note = (unit: string, locale: Locale, base: { area: WarningArea; label: string }) => {
    const id = `${locale}|${unit}`
    const current = found.get(id) ?? {
      ...base,
      id,
      heading: headingOf(base.area),
      locale,
      stale: false,
      untranslated: 0,
      drifted: 0,
    }
    found.set(id, current)
    return current
  }

  const blocks = await query<{ id: string; type: string; slug: string; translations: Record<string, TranslationRow> }>(
    `select b.id, b.type, p.slug,
            coalesce(jsonb_object_agg(t.locale, jsonb_build_object('content', t.content, 'status', t.status))
                     filter (where t.locale is not null), '{}'::jsonb) as translations
       from blocks b
       join pages p on p.id = b.page_id
       left join block_translations t on t.block_id = b.id
      where b.deleted_at is null and b.is_visible and p.status = 'published' and p.deleted_at is null
      group by b.id, p.slug, b.position
      order by p.slug, b.position`,
  )
  const pages = await query<{ slug: string; seo: Record<string, Record<string, unknown> | undefined> | null }>(
    `select slug, seo from pages where status = 'published' and deleted_at is null order by slug`,
  )
  const entries = await query<{
    id: string
    collection: string
    slug: string
    translations: Record<string, TranslationRow>
  }>(
    `select e.id, e.collection, e.slug,
            coalesce(jsonb_object_agg(t.locale, jsonb_build_object('data', t.data, 'status', t.status))
                     filter (where t.locale is not null), '{}'::jsonb) as translations
       from entries e
       left join entry_translations t on t.entry_id = e.id
      where e.deleted_at is null and e.is_visible
      group by e.id, e.collection, e.position
      order by e.collection, e.position`,
  )

  for (const locale of targets) {
    for (const page of pages.filter((candidate) => isServedIn(candidate.slug, locale))) {
      for (const block of blocks.filter((row) => row.slug === page.slug)) {
        const definition = getBlockDefinition(block.type)
        const label = definition?.label ?? block.type
        const source = block.translations[SOURCE_LOCALE]?.content
        const translation = block.translations[locale]
        const missing = definition ? untranslatedFields(copyOf(definition.form, source), translation?.content) : 0
        if (translation?.status === 'stale' || missing > 0) {
          const warning = note(`block:${block.id}`, locale, { area: { kind: 'page', slug: page.slug }, label })
          warning.stale = translation?.status === 'stale'
          warning.untranslated = missing
        }
      }

      const english = page.seo?.[SOURCE_LOCALE]
      const missing = english ? untranslatedFields(seoCopy(english), seoCopy(page.seo?.[locale])) : 0
      if (missing > 0) {
        note(`seo:${page.slug}`, locale, { area: { kind: 'page', slug: page.slug }, label: SEARCH_LISTING }).untranslated =
          missing
      }
    }

    for (const entry of entries) {
      const translation = entry.translations[locale]
      const form = getCollectionDefinition(entry.collection)?.form
      const english = entry.translations[SOURCE_LOCALE]?.data
      const missing = form ? untranslatedFields(copyOf(form, english), translation?.data) : 0
      if (translation?.status === 'stale' || missing > 0) {
        const warning = note(`entry:${entry.collection}:${entry.id}`, locale, {
          area: { kind: 'collection', key: entry.collection },
          label: entry.slug,
        })
        warning.stale = translation?.status === 'stale'
        warning.untranslated = missing
      }
    }
  }

  for (const unit of translationDrift(live, next)) {
    // A page's slug can hold slashes itself, `work/merch`, so the cut is the last one.
    const cut = unit.where.lastIndexOf('/')
    const page = unit.where.slice(0, cut)
    const rest = unit.where.slice(cut + 1)
    const label = unit.key.startsWith('seo:')
      ? SEARCH_LISTING
      : unit.key.startsWith('entry:')
        ? rest
        : (getBlockDefinition(rest)?.label ?? rest)
    note(unit.key, unit.locale, { area: areaOfKey(unit.key, page), label }).drifted = unit.places.length
  }

  return [...found.values()]
}

function headingOf(area: WarningArea): string {
  if (area.kind === 'page') return area.slug === ROOT_SLUG ? '/' : `/${area.slug}`
  if (area.key === 'posts') return 'Posts'
  return getCollectionDefinition(area.key)?.label ?? area.key
}
