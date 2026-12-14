import {
  getCollectionDefinition,
  isResolvedReference,
  LOCALES,
  SOURCE_LOCALE,
  type Locale,
} from '@norav/content-schema'
import { withoutFigureSizes } from './figure-sizes'
import { mediaRefId, toMediaRef } from './media-refs'

/**
 * Turns what a publication says back into what the drafts store.
 *
 * Publishing resolves the drafts for the site: a library id becomes the file's
 * URL, a card's id becomes the card, a Russian field left empty becomes the
 * English one, and the library adds focal points, alt text, posters and
 * figure sizes beside its files. Copying an old version into the drafts undoes
 * each of those, so the copy publishes as that version did, and stays the kind
 * of draft an editor can work on: files by id, cards by id, and in Russian
 * only what differs from English.
 *
 * What it can't tell apart it leaves as the publication has it: alt text the
 * content wrote itself that matches the library's is dropped, since publish
 * adds the same words back; a poster the content picked that is the video's
 * own poster is emptied, for the same reason.
 */

/** What the library knew about a file, enough to undo what publish added beside it. */
export interface LibraryFile {
  mime: string
  alt: Readonly<Record<string, string>>
  posterId: string | null
}

export interface LibraryIndex {
  /** Every URL a file has had, to the entry that holds that file now. */
  idByUrl: ReadonlyMap<string, string>
  files: ReadonlyMap<string, LibraryFile>
}

interface MediaRow {
  id: string
  url: string
  mime: string
  alt: Record<string, string> | null
  poster_id: string | null
  replaced_by: string | null
}

/** The most replacements followed from an old URL to the entry that holds the file now. */
const REPLACEMENT_HOPS = 20

/**
 * Indexes the whole library, trash included. A replaced file's old URL leads
 * to the entry that replaced it, which is the same file to the content; a URL
 * of a file since deleted leads to that file, so a publish says it's gone.
 */
export function libraryIndex(rows: readonly MediaRow[]): LibraryIndex {
  const byId = new Map(rows.map((row) => [row.id, row]))
  const current = (id: string): string => {
    let at = id
    for (let hop = 0; hop < REPLACEMENT_HOPS; hop += 1) {
      const next = byId.get(at)?.replaced_by
      if (!next || !byId.has(next)) return at
      at = next
    }
    return at
  }
  return {
    idByUrl: new Map(rows.map((row) => [row.url, current(row.id)])),
    files: new Map(
      rows.map((row) => [row.id, { mime: row.mime, alt: row.alt ?? {}, posterId: row.poster_id }]),
    ),
  }
}

const POSTER_KEYS = ['poster', 'image'] as const

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/**
 * One published value back to a draft value. `localeAt` names the language a
 * place is read in, as publish named it when it added alt text there.
 */
export function unpublishValue(value: unknown, index: LibraryIndex, localeAt: (path: string) => string | null): unknown {
  const walk = (node: unknown, path: string): unknown => {
    if (typeof node === 'string') {
      const id = index.idByUrl.get(node)
      return id ? toMediaRef(id) : node
    }
    if (Array.isArray(node)) return node.map((item, at) => walk(item, join(path, String(at))))
    if (!isPlainObject(node)) return node
    if (isResolvedReference(node)) return node.ref

    const out: Record<string, unknown> = {}
    for (const [key, item] of Object.entries(node)) out[key] = walk(item, join(path, key))
    return withoutLibraryDetails(out, index, path, localeAt)
  }
  return walk(value, '')
}

/** Takes away the focal point, alt text and poster publish put beside a file. */
function withoutLibraryDetails(
  node: Record<string, unknown>,
  index: LibraryIndex,
  path: string,
  localeAt: (path: string) => string | null,
): Record<string, unknown> {
  const out = { ...node }
  for (const [key, item] of Object.entries(node)) {
    const id = mediaRefId(item)
    if (!id) continue
    const file = index.files.get(id)
    delete out[`${key}Focus`]

    const altKey = `${key}Alt`
    const locale = localeAt(join(path, key))
    const libraryAlt = locale ? (file?.alt[locale]?.trim() ?? '') : ''
    if (libraryAlt && out[altKey] === libraryAlt) delete out[altKey]

    if (file?.mime.startsWith('video/') && file.posterId) {
      const poster = toMediaRef(file.posterId)
      const filled = POSTER_KEYS.find((candidate) => out[candidate] === poster)
      if (filled) out[filled] = ''
    }
  }
  return out
}

function join(path: string, key: string): string {
  return path ? `${path}.${key}` : key
}

/**
 * What a translation stores: the parts of its published value that differ from
 * the source language's. Publish fills every part a translation leaves out from
 * the source, so this publishes the same, and an untranslated field stays
 * untranslated rather than becoming a copy of the English.
 */
export function translationOverlay(published: unknown, source: unknown): unknown {
  return prune(published, source) ?? {}
}

function prune(value: unknown, source: unknown): unknown {
  if (Array.isArray(value)) {
    const items = value.map((item, at) => prune(item, Array.isArray(source) ? source[at] : undefined))
    if (items.every((item) => item === undefined)) return undefined
    // A list is merged row by row, by position: a row with nothing of its own
    // stays, empty, so the rows after it keep their places.
    return items.map((item) => (item === undefined ? {} : item))
  }
  if (isPlainObject(value)) {
    const out: Record<string, unknown> = {}
    for (const [key, item] of Object.entries(value)) {
      const kept = prune(item, isPlainObject(source) ? source[key] : undefined)
      if (kept !== undefined) out[key] = kept
    }
    return Object.keys(out).length > 0 ? out : undefined
  }
  return Object.is(value, source) ? undefined : value
}

/** A locale's published value, read in that locale. */
const inLocale = (locale: Locale) => () => locale

/** A section's content per language, as the drafts store it. */
export function draftBlockContent(
  type: string,
  published: Partial<Record<Locale, Record<string, unknown>>>,
  index: LibraryIndex,
): Record<Locale, unknown> {
  const read = (locale: Locale) => {
    const value = published[locale]
    return value ? withoutFigureSizes(type, unpublishValue(value, index, inLocale(locale)) as Record<string, unknown>) : undefined
  }
  const source = read(SOURCE_LOCALE) ?? {}
  return Object.fromEntries(
    LOCALES.map((locale) => [locale, locale === SOURCE_LOCALE ? source : translationOverlay(read(locale) ?? source, source)]),
  ) as Record<Locale, unknown>
}

/** A section's settings, which every language shares: each locale's copy is the same. */
export function draftBlockSettings(published: Record<string, unknown>, index: LibraryIndex): Record<string, unknown> {
  return unpublishValue(published, index, () => null) as Record<string, unknown>
}

/** A page's search listing, keyed by language at its top. */
export function draftSeo(published: Record<string, unknown>, index: LibraryIndex): Record<string, unknown> {
  return unpublishValue(published, index, (path) => {
    const head = path.split('.')[0]
    return (LOCALES as readonly string[]).includes(head ?? '') ? head! : null
  }) as Record<string, unknown>
}

/** A setting. The theme's colours are worked out at publish, so only its choices go back. */
export function draftSetting(key: string, published: unknown, index: LibraryIndex): unknown {
  const value = unpublishValue(published, index, () => null)
  if (key === 'theme' && isPlainObject(value)) {
    return Object.fromEntries(Object.entries(value).filter(([field]) => field !== 'tokens'))
  }
  return value
}

export interface DraftEntry {
  data: Record<string, unknown>
  translations: Record<Locale, unknown>
}

/**
 * A collection row. Publish lays its shared columns and its translated text
 * side by side; the collection's data schema says which keys are which.
 * Null for a collection the registry no longer has.
 */
export function draftEntry(
  collection: string,
  published: Partial<Record<Locale, Record<string, unknown>>>,
  index: LibraryIndex,
): DraftEntry | null {
  const definition = getCollectionDefinition(collection)
  if (!definition) return null
  const dataKeys = new Set(objectKeys(definition.data))
  const split = (locale: Locale) => {
    const row = published[locale]
    if (!row) return undefined
    const value = unpublishValue(row, index, inLocale(locale)) as Record<string, unknown>
    const data: Record<string, unknown> = {}
    const content: Record<string, unknown> = {}
    for (const [key, item] of Object.entries(value)) (dataKeys.has(key) ? data : content)[key] = item
    return { data, content }
  }
  const source = split(SOURCE_LOCALE) ?? { data: {}, content: {} }
  return {
    data: source.data,
    translations: Object.fromEntries(
      LOCALES.map((locale) => [
        locale,
        locale === SOURCE_LOCALE ? source.content : translationOverlay(split(locale)?.content ?? source.content, source.content),
      ]),
    ) as Record<Locale, unknown>,
  }
}

/** The keys a Zod object schema declares; none for any other kind of schema. */
function objectKeys(schema: unknown): string[] {
  const shape = (schema as { shape?: unknown } | null)?.shape
  return isPlainObject(shape) ? Object.keys(shape) : []
}

export interface DraftPost {
  slug: string
  publishedAt: string
  cover: string
  tags: string[]
  /** Empty strings for a language the post was published without: it falls back to English. */
  translations: Record<Locale, { title: string; excerpt: string; bodyHtml: string; seo: Record<string, unknown> }>
}

const IMG_SRC = /(<img\b[^>]*?\ssrc=)(["'])([^"']+)\2/gi

/** A post body's pictures back to library ids. */
export function draftPostBody(html: string, index: LibraryIndex): string {
  return html.replace(IMG_SRC, (match, head: string, quote: string, url: string) => {
    const id = index.idByUrl.get(url)
    return id ? `${head}${quote}${toMediaRef(id)}${quote}` : match
  })
}

const text = (value: unknown): string => (typeof value === 'string' ? value : '')

/** A post, from each language's published copy of it. */
export function draftPost(
  slug: string,
  published: Partial<Record<Locale, Record<string, unknown>>>,
  index: LibraryIndex,
): DraftPost {
  const source = published[SOURCE_LOCALE] ?? {}
  const copyIn = (locale: Locale) => {
    const data = published[locale]
    // A language the post had no copy in published the English, marked as such.
    if (!data || (locale !== SOURCE_LOCALE && data.lang !== locale)) {
      return { title: '', excerpt: '', bodyHtml: '', seo: {} }
    }
    const unresolved = unpublishValue(data, index, inLocale(locale)) as Record<string, unknown>
    return {
      title: text(unresolved.title),
      excerpt: text(unresolved.excerpt),
      bodyHtml: draftPostBody(text(data.bodyHtml), index),
      seo: isPlainObject(unresolved.seo) ? unresolved.seo : {},
    }
  }
  const cover = unpublishValue(source.cover ?? '', index, () => null)
  return {
    slug,
    publishedAt: text(source.publishedAt),
    cover: typeof cover === 'string' ? cover : '',
    tags: Array.isArray(source.tags) ? source.tags.filter((tag): tag is string => typeof tag === 'string') : [],
    translations: Object.fromEntries(LOCALES.map((locale) => [locale, copyIn(locale)])) as DraftPost['translations'],
  }
}
