import {
  getBlockDefinition,
  getCollectionDefinition,
  LOCALES,
  SOURCE_LOCALE,
  type Locale,
} from '@norav/content-schema'
import { query, queryOne, type Queries } from './db'
import { pagePath } from './pages'
import { isServedIn } from './served-pages'
import { liveSource } from './translation-drift'
import { SEARCH_LISTING } from './translation-warnings'
import {
  describeCell,
  driftKey,
  postCopy,
  TRANSLATED_SETTINGS,
  type PostCopy,
  type StoredStatus,
  type TranslationCell,
  type UnitRef,
} from './translation-state'

/**
 * The Translations screen's matrix: every unit with words down the side,
 * every language but the source across the top, each cell missing, stale or
 * ready.
 */

/** Where a cell opens its unit, in side-by-side mode. */
export type OpenTarget =
  | { kind: 'section'; slug: string; id: string }
  | { kind: 'row'; collection: string; id: string }
  | { kind: 'post'; id: string }
  | { kind: 'seo'; slug: string }
  | { kind: 'profile' }

export interface TranslationItem {
  unit: UnitRef
  /** The heading it is listed under: a page's path, a collection's name, Posts or Site. */
  group: string
  label: string
  /** Not on the site as it stands: a hidden section or row, a draft page or post. */
  offSite: boolean
  open: OpenTarget
  cells: Partial<Record<Locale, TranslationCell>>
}

export interface TranslationMatrix {
  locales: Locale[]
  items: TranslationItem[]
}

type Db = Pick<Queries, 'query' | 'queryOne'>
type Translations<T> = Partial<Record<Locale, T>>

interface ReviewRow {
  unit_type: string
  unit_id: string
  locale: Locale
  status: 'ready' | 'stale' | null
  source: unknown
  reviewed_at: string | null
}

const TARGETS = LOCALES.filter((locale) => locale !== SOURCE_LOCALE)
const PROFILE = 'profile'

/** Every unit with words, in the order the admin lists them: pages, collections, posts, then the profile. */
export async function translationMatrix(options: { withChanges?: boolean } = {}, db: Db = { query, queryOne }): Promise<TranslationMatrix> {
  const pages = await db.query<{ id: string; slug: string; status: string; seo: Translations<Record<string, unknown>> | null }>(
    `select id::text, slug, status, seo from pages where status <> 'archived' and deleted_at is null order by slug`,
  )
  const blocks = await db.query<{
    id: string
    type: string
    page_id: string
    is_visible: boolean
    translations: Translations<{ content: unknown; status: StoredStatus }>
  }>(
    `select b.id::text, b.type, b.page_id::text, b.is_visible,
            coalesce(jsonb_object_agg(t.locale, jsonb_build_object('content', t.content, 'status', t.status))
                     filter (where t.locale is not null), '{}'::jsonb) as translations
       from blocks b
       join pages p on p.id = b.page_id
       left join block_translations t on t.block_id = b.id
      where b.deleted_at is null and p.deleted_at is null
      group by b.id
      order by b.page_id, b.position`,
  )
  const entries = await db.query<{
    id: string
    collection: string
    slug: string
    is_visible: boolean
    translations: Translations<{ data: unknown; status: StoredStatus }>
  }>(
    `select e.id::text, e.collection, e.slug, e.is_visible,
            coalesce(jsonb_object_agg(t.locale, jsonb_build_object('data', t.data, 'status', t.status))
                     filter (where t.locale is not null), '{}'::jsonb) as translations
       from entries e
       left join entry_translations t on t.entry_id = e.id
      where e.deleted_at is null
      group by e.id
      order by e.collection, e.position`,
  )
  const posts = await db.query<{ id: string; slug: string; status: string; translations: Translations<PostCopy> }>(
    `select p.id::text, p.slug, p.status,
            coalesce(jsonb_object_agg(t.locale, jsonb_build_object('title', t.title, 'excerpt', t.excerpt,
                                                                   'bodyHtml', t.body_html, 'seo', t.seo))
                     filter (where t.locale is not null), '{}'::jsonb) as translations
       from posts p
       left join post_translations t on t.post_id = p.id
      where p.deleted_at is null and p.status <> 'archived'
      group by p.id
      order by coalesce(p.published_at, p.created_at) desc`,
  )
  const settings = await db.query<{ key: string; value: unknown; translations: Translations<unknown> }>(
    `select s.key, s.value,
            coalesce(jsonb_object_agg(t.locale, t.value) filter (where t.locale is not null), '{}'::jsonb) as translations
       from settings s
       left join setting_translations t on t.key = s.key
      where s.key = any($1)
      group by s.key`,
    [Object.keys(TRANSLATED_SETTINGS)],
  )
  // The English each was reviewed against is read only to list what changed: the count needs none of it.
  const reviewRows = await db.query<ReviewRow>(
    `select unit_type, unit_id, locale, status, ${options.withChanges ? 'source' : 'null as source'}, reviewed_at::text
       from translation_reviews`,
  )
  const reviews = new Map(reviewRows.map((row) => [`${row.unit_type}:${row.unit_id}:${row.locale}`, row]))
  const live = options.withChanges
    ? (await db.queryOne<{ payload: unknown }>(`select payload from publications order by version desc limit 1`))?.payload
    : undefined

  const cellsOf = (
    unit: UnitRef,
    kind: string,
    source: unknown,
    translationOf: (locale: Locale) => { document: unknown; status: StoredStatus | null },
    context: { collection?: string; slug?: string } = {},
    targets: readonly Locale[] = TARGETS,
  ): Partial<Record<Locale, TranslationCell>> => {
    const cells: Partial<Record<Locale, TranslationCell>> = {}
    for (const locale of targets) {
      const { document, status } = translationOf(locale)
      const review = reviews.get(`${unit.type}:${unit.id}:${locale}`)
      const ownStatus = unit.type === 'block' || unit.type === 'entry' ? status : (review?.status ?? null)
      const reviewed = review?.source ?? null
      const base =
        reviewed ?? (options.withChanges && ownStatus === 'stale' ? (liveSource(live, driftKey(unit, context)) ?? null) : null)
      cells[locale] = describeCell({
        type: unit.type,
        kind,
        source,
        translation: document,
        status: ownStatus,
        base,
        since: reviewed !== null ? 'review' : base !== null ? 'live' : null,
        reviewedAt: review?.reviewed_at ?? null,
      })
    }
    return cells
  }

  const items: TranslationItem[] = []
  for (const page of pages) {
    // The Lab's pages are English only: no other language publishes them, so nothing there is to translate.
    const targets = TARGETS.filter((locale) => isServedIn(page.slug, locale))
    if (targets.length === 0) continue
    const group = pagePath(page.slug)
    const draftPage = page.status !== 'published'
    const english = page.seo?.[SOURCE_LOCALE]
    if (english && Object.values(english).some((value) => typeof value === 'string' && value.trim())) {
      const unit: UnitRef = { type: 'seo', id: page.id }
      items.push({
        unit,
        group,
        label: SEARCH_LISTING,
        offSite: draftPage,
        open: { kind: 'seo', slug: page.slug },
        cells: cellsOf(unit, 'seo', english, (locale) => {
          const listing = page.seo?.[locale]
          return { document: listing && Object.keys(listing).length > 0 ? listing : undefined, status: null }
        }, { slug: page.slug }, targets),
      })
    }
    for (const block of blocks.filter((row) => row.page_id === page.id)) {
      const definition = getBlockDefinition(block.type)
      if (!definition) continue
      const unit: UnitRef = { type: 'block', id: block.id }
      items.push({
        unit,
        group,
        label: definition.label,
        offSite: draftPage || !block.is_visible,
        open: { kind: 'section', slug: page.slug, id: block.id },
        cells: cellsOf(unit, block.type, block.translations[SOURCE_LOCALE]?.content ?? {}, (locale) => ({
          document: block.translations[locale]?.content,
          status: block.translations[locale]?.status ?? null,
        }), {}, targets),
      })
    }
  }

  for (const entry of entries) {
    const definition = getCollectionDefinition(entry.collection)
    if (!definition) continue
    const unit: UnitRef = { type: 'entry', id: entry.id }
    items.push({
      unit,
      group: definition.label,
      label: entry.slug,
      offSite: !entry.is_visible,
      open: { kind: 'row', collection: entry.collection, id: entry.id },
      cells: cellsOf(unit, entry.collection, entry.translations[SOURCE_LOCALE]?.data ?? {}, (locale) => ({
        document: entry.translations[locale]?.data,
        status: entry.translations[locale]?.status ?? null,
      }), { collection: entry.collection }),
    })
  }

  for (const post of posts) {
    const unit: UnitRef = { type: 'post', id: post.id }
    const english = post.translations[SOURCE_LOCALE]
    items.push({
      unit,
      group: 'Posts',
      label: english?.title?.trim() || post.slug,
      offSite: post.status !== 'published',
      open: { kind: 'post', id: post.id },
      cells: cellsOf(unit, 'post', postCopy(english), (locale) => {
        const copy = post.translations[locale]
        // The site shows a Russian post once it has a title; until then it shows the English.
        return { document: copy?.title?.trim() ? postCopy(copy) : undefined, status: null }
      }),
    })
  }

  for (const setting of settings) {
    if (setting.key !== PROFILE) continue
    const unit: UnitRef = { type: 'setting', id: setting.key }
    items.push({
      unit,
      group: 'Site',
      label: 'Profile',
      offSite: false,
      open: { kind: 'profile' },
      cells: cellsOf(unit, setting.key, setting.value, (locale) => ({ document: setting.translations[locale], status: null })),
    })
  }

  // A unit with no words in English has nothing to translate.
  return { locales: TARGETS, items: items.filter((item) => Object.values(item.cells).some((cell) => cell && cell.fields > 0)) }
}

/** How many cells need work: missing or behind English. The number beside Translations in the menu. */
export function needsWork(matrix: TranslationMatrix): number {
  return matrix.items.reduce(
    (count, item) => count + Object.values(item.cells).filter((cell) => cell && cell.state !== 'ready').length,
    0,
  )
}
