import {
  BLOCK_REGISTRY,
  getAtPath,
  getBlockDefinition,
  getCollectionDefinition,
  LOCALES,
  SOURCE_LOCALE,
  type FormField,
  type Locale,
} from '@norav/content-schema'
import type { Queries } from './db'
import { likePrefix } from './duplicate'
import { pagePath } from './pages'
import { oneLine, sectionHeading } from './trash'

export type SearchKind = 'section' | 'row' | 'post' | 'media'

export interface SearchHit {
  kind: SearchKind
  id: string
  /** What the item is called: a section's heading, a row's or post's title, a file's name. */
  title: string
  /** What it is: "Hero", "Projects", "Post", "File". */
  type: string
  /** Where it lives, as the editor reads it: "/about", "Projects", "Posts", "Media". */
  place: string
  /** The page slug or collection key that holds it. */
  parent: string
  /** Where in it the text matched: a form path, opened by the editor. */
  field?: string
  fieldLabel?: string
  locale?: Locale
  /** The matched text with a little around it. */
  snippet: string
  score: number
}

/** One piece of text an item shows, and how much a match in it says about the item. */
export interface TextLeaf {
  path: string
  label: string
  text: string
  weight: number
}

const WEIGHT = { title: 5, line: 3, paragraph: 2, body: 1 } as const
const TITLE_FIELDS = new Set(['title', 'heading', 'name', 'label', 'role', 'company'])
const MIN_QUERY = 2
const MAX_QUERY = 100
const SNIPPET_AROUND = 40
const DEFAULT_LIMIT = 30
// How many matches of each kind the database hands over to be ranked: enough
// that the best ones are among them, without loading every row on a short query.
const CANDIDATES = 200

/**
 * Every piece of text a form shows, with its path, its label and its weight:
 * a title field counts most, a line of text more than a paragraph, and rich
 * text least. Repeater rows are addressed one by one so a hit opens its row.
 */
export function textLeaves(
  form: FormField[],
  value: unknown,
  source: 'content' | 'data' | 'settings' = 'content',
  prefix = '',
  labelPrefix = '',
): TextLeaf[] {
  const leaves: TextLeaf[] = []
  for (const field of form) {
    if ((field.source ?? 'content') !== source) continue
    const path = prefix ? `${prefix}.${field.field}` : field.field
    const label = `${labelPrefix}${field.label}`

    if (field.control === 'group') {
      leaves.push(...textLeaves(field.fields ?? [], value, source, path, `${label} › `))
      continue
    }
    if (field.control === 'repeater') {
      const rows = getAtPath(value, path)
      if (!Array.isArray(rows)) continue
      rows.forEach((_row, index) => {
        leaves.push(...textLeaves(field.fields ?? [], value, source, `${path}.${index}`, `${label} ${index + 1} › `))
      })
      continue
    }
    if (field.control === 'link') {
      const text = getAtPath(value, `${path}.label`)
      if (typeof text === 'string' && text.trim()) leaves.push({ path, label, text, weight: WEIGHT.line })
      continue
    }
    if (field.control === 'gallery') {
      const items = getAtPath(value, path)
      if (!Array.isArray(items)) continue
      for (const item of items) {
        for (const part of ['alt', 'caption']) {
          const text = getAtPath(item, part)
          if (typeof text === 'string' && text.trim()) leaves.push({ path, label, text, weight: WEIGHT.paragraph })
        }
      }
      continue
    }

    const text = getAtPath(value, path)
    if (typeof text !== 'string' || !text.trim()) continue
    if (field.control === 'text' || field.control === 'slug') {
      leaves.push({ path, label, text, weight: TITLE_FIELDS.has(field.field) ? WEIGHT.title : WEIGHT.line })
    } else if (field.control === 'textarea') {
      leaves.push({ path, label, text, weight: WEIGHT.paragraph })
    } else if (field.control === 'richText') {
      leaves.push({ path, label, text: plainText(text), weight: WEIGHT.body })
    }
  }
  return leaves
}

export function plainText(html: string): string {
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * How well a text matches: the whole of it beats its start, a word's start
 * beats the middle of one, and no match is zero. Case and accents don't count.
 */
export function matchQuality(text: string, query: string): number {
  const haystack = fold(text)
  const needle = fold(query)
  if (!needle) return 0
  const at = haystack.indexOf(needle)
  if (at === -1) return 0
  if (haystack === needle) return 4
  if (at === 0) return 3
  if (/[\s\p{P}]/u.test(haystack[at - 1] ?? '')) return 2
  return 1
}

function fold(text: string): string {
  return text.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
}

/** The match with a little text either side, cut at word boundaries. */
export function snippetAround(text: string, query: string): string {
  const flat = text.replace(/\s+/g, ' ').trim()
  const at = fold(flat).indexOf(fold(query))
  if (at === -1 || flat.length <= SNIPPET_AROUND * 2 + query.length) return oneLine(flat, SNIPPET_AROUND * 3)
  let start = Math.max(0, at - SNIPPET_AROUND)
  let end = Math.min(flat.length, at + query.length + SNIPPET_AROUND)
  if (start > 0) start = flat.indexOf(' ', start) + 1 || start
  if (end < flat.length) end = flat.lastIndexOf(' ', end) > at + query.length ? flat.lastIndexOf(' ', end) : end
  return `${start > 0 ? '…' : ''}${flat.slice(start, end).trim()}${end < flat.length ? '…' : ''}`
}

interface Candidate {
  leaves: (TextLeaf & { locale?: Locale })[]
  base: Omit<SearchHit, 'field' | 'fieldLabel' | 'locale' | 'snippet' | 'score'>
}

/** The best match among an item's texts, or null when none matches. */
export function bestHit({ leaves, base }: Candidate, query: string): SearchHit | null {
  let best: SearchHit | null = null
  for (const leaf of leaves) {
    const quality = matchQuality(leaf.text, query)
    if (!quality) continue
    // The source language wins a tie: it is the copy the others follow.
    const score = leaf.weight * quality + (leaf.locale === SOURCE_LOCALE || !leaf.locale ? 0.5 : 0)
    if (best && best.score >= score) continue
    best = {
      ...base,
      field: leaf.path || undefined,
      fieldLabel: leaf.label || undefined,
      locale: leaf.locale,
      snippet: snippetAround(leaf.text, query),
      score,
    }
  }
  return best
}

/** Sections, rows, posts and files whose text holds the query, the best matches first. */
export async function searchContent(db: Queries, rawQuery: string, limit = DEFAULT_LIMIT): Promise<SearchHit[]> {
  const query = rawQuery.trim().slice(0, MAX_QUERY)
  if (query.length < MIN_QUERY) return []
  const like = `%${likePrefix(query).slice(0, -1)}%`

  const [sections, rows, posts, files] = await Promise.all([
    sectionCandidates(db, like, query),
    rowCandidates(db, like),
    postCandidates(db, like),
    fileCandidates(db, like),
  ])
  return [...sections, ...rows, ...posts, ...files]
    .map((candidate) => bestHit(candidate, query))
    .filter((hit): hit is SearchHit => hit !== null)
    .sort((a, b) => b.score - a.score || a.title.localeCompare(b.title))
    .slice(0, limit)
}

type Translations = Partial<Record<Locale, unknown>>

async function sectionCandidates(db: Queries, like: string, query: string): Promise<Candidate[]> {
  // A section's type is a name too: "hero" finds the hero even with no text in it.
  const types = typesNamed(query)
  const rows = await db.query<{ id: string; type: string; slug: string; translations: Translations }>(
    `select b.id, b.type, p.slug,
            jsonb_object_agg(t.locale, t.content) filter (where t.locale is not null) as translations
       from blocks b
       join pages p on p.id = b.page_id
       left join block_translations t on t.block_id = b.id
      where b.deleted_at is null
      group by b.id, b.type, p.slug
     having bool_or(t.content::text ilike $1 escape '\\') or b.type = any($2::text[])
      limit $3`,
    [like, types, CANDIDATES],
  )
  return rows.map((row) => {
    const definition = getBlockDefinition(row.type)
    const form = definition?.form ?? []
    const translations = row.translations ?? {}
    const label = definition?.label ?? row.type
    return {
      base: {
        kind: 'section' as const,
        id: row.id,
        title: sectionHeading(form, translations[SOURCE_LOCALE]) || label,
        type: label,
        place: pagePath(row.slug),
        parent: row.slug,
      },
      leaves: [
        { path: '', label: '', text: label, weight: WEIGHT.line },
        ...localeLeaves(form, translations, 'content'),
      ],
    }
  })
}

function typesNamed(query: string): string[] {
  return Object.keys(BLOCK_REGISTRY).filter(
    (type) => matchQuality(getBlockDefinition(type)?.label ?? type, query) > 0 || matchQuality(type, query) > 0,
  )
}

async function rowCandidates(db: Queries, like: string): Promise<Candidate[]> {
  const rows = await db.query<{ id: string; collection: string; slug: string; data: unknown; translations: Translations }>(
    `select e.id, e.collection, e.slug, e.data,
            jsonb_object_agg(t.locale, t.data) filter (where t.locale is not null) as translations
       from entries e
       left join entry_translations t on t.entry_id = e.id
      where e.deleted_at is null
      group by e.id, e.collection, e.slug, e.data
     having bool_or(t.data::text ilike $1 escape '\\') or e.data::text ilike $1 escape '\\' or e.slug ilike $1 escape '\\'
      limit $2`,
    [like, CANDIDATES],
  )
  return rows.flatMap((row) => {
    const definition = getCollectionDefinition(row.collection)
    if (!definition) return []
    const translations = row.translations ?? {}
    const title = getAtPath(translations[SOURCE_LOCALE], definition.titleField)
    return [
      {
        base: {
          kind: 'row' as const,
          id: row.id,
          title: typeof title === 'string' && title.trim() ? oneLine(title) : row.slug,
          type: definition.label,
          place: definition.label,
          parent: row.collection,
        },
        leaves: [
          ...localeLeaves(definition.form, translations, 'content'),
          ...textLeaves(definition.form, row.data, 'data'),
          { path: '', label: 'Address', text: row.slug, weight: WEIGHT.paragraph },
        ],
      },
    ]
  })
}

async function postCandidates(db: Queries, like: string): Promise<Candidate[]> {
  const rows = await db.query<{
    id: string
    slug: string
    translations: Partial<Record<Locale, { title: string; excerpt: string; body: string; seo: Record<string, unknown> }>>
  }>(
    `select p.id, p.slug,
            jsonb_object_agg(t.locale, jsonb_build_object('title', t.title, 'excerpt', t.excerpt, 'body', t.body_html, 'seo', t.seo))
              filter (where t.locale is not null) as translations
       from posts p
       left join post_translations t on t.post_id = p.id
      where p.deleted_at is null
      group by p.id, p.slug
     having bool_or(t.title ilike $1 escape '\\' or t.excerpt ilike $1 escape '\\' or t.body_html ilike $1 escape '\\'
                    or t.seo::text ilike $1 escape '\\') or p.slug ilike $1 escape '\\'
      limit $2`,
    [like, CANDIDATES],
  )
  return rows.map((row) => {
    const translations = row.translations ?? {}
    const source = translations[SOURCE_LOCALE]
    const leaves: Candidate['leaves'] = [{ path: 'slug', label: 'Address', text: row.slug, weight: WEIGHT.paragraph }]
    for (const locale of LOCALES) {
      const text = translations[locale]
      if (!text) continue
      const seo = text.seo ?? {}
      leaves.push(
        { path: 'title', label: 'Title', text: text.title, weight: WEIGHT.title, locale },
        { path: 'excerpt', label: 'Excerpt', text: text.excerpt, weight: WEIGHT.line, locale },
        { path: 'body', label: 'Body', text: plainText(text.body), weight: WEIGHT.body, locale },
        { path: 'seo.title', label: 'Search title', text: String(seo.title ?? ''), weight: WEIGHT.paragraph, locale },
        { path: 'seo.description', label: 'Search description', text: String(seo.description ?? ''), weight: WEIGHT.paragraph, locale },
      )
    }
    return {
      base: {
        kind: 'post' as const,
        id: row.id,
        title: source?.title.trim() ? oneLine(source.title) : row.slug,
        type: 'Post',
        place: 'Posts',
        parent: 'posts',
      },
      leaves,
    }
  })
}

async function fileCandidates(db: Queries, like: string): Promise<Candidate[]> {
  const rows = await db.query<{ id: string; name: string; alt: Translations; caption: Translations }>(
    `select id, name, alt, caption from media
      where deleted_at is null and purged_at is null
        and (name ilike $1 escape '\\' or alt::text ilike $1 escape '\\' or caption::text ilike $1 escape '\\')
      limit $2`,
    [like, CANDIDATES],
  )
  return rows.map((row) => {
    const leaves: Candidate['leaves'] = [{ path: 'name', label: 'Name', text: row.name, weight: WEIGHT.title }]
    for (const locale of LOCALES) {
      const alt = row.alt?.[locale]
      const caption = row.caption?.[locale]
      if (typeof alt === 'string') leaves.push({ path: 'alt', label: 'Alt text', text: alt, weight: WEIGHT.line, locale })
      if (typeof caption === 'string') leaves.push({ path: 'caption', label: 'Caption', text: caption, weight: WEIGHT.paragraph, locale })
    }
    return {
      base: { kind: 'media' as const, id: row.id, title: row.name || 'Untitled file', type: 'File', place: 'Media', parent: 'media' },
      leaves,
    }
  })
}

function localeLeaves(form: FormField[], translations: Translations, source: 'content'): Candidate['leaves'] {
  return LOCALES.flatMap((locale) =>
    translations[locale] === undefined
      ? []
      : textLeaves(form, translations[locale], source).map((leaf) => ({ ...leaf, locale })),
  )
}
