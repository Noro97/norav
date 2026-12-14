import { z } from 'zod'
import { IN_TRASH } from './media-retention'
import { normalizeTag, TAG } from './media-tags'

/**
 * How the library is asked for its files: what to look in, what to match, in
 * which order and which page of it. Plain data and SQL, so the route only reads
 * and answers, and a test can check what each question selects.
 */
export const MEDIA_PAGE_SIZE = 48
export const MEDIA_KINDS = ['image', 'video', 'document'] as const
export type MediaKindFilter = (typeof MEDIA_KINDS)[number]
export const MEDIA_SORTS = ['date', 'name', 'size'] as const
export type MediaSort = (typeof MEDIA_SORTS)[number]
export const MEDIA_STATUSES = ['library', 'unused', 'trash'] as const
export type MediaStatus = (typeof MEDIA_STATUSES)[number]

export const tagSchema = z
  .string()
  .transform(normalizeTag)
  .pipe(z.string().regex(TAG, 'A tag is up to 40 letters, digits, spaces or dashes.'))

const first = (value: unknown) => (Array.isArray(value) ? value[0] : value)

export const mediaListSchema = z.object({
  q: z.preprocess(first, z.string().trim().max(100).optional()),
  kind: z.preprocess(first, z.enum(MEDIA_KINDS).optional()),
  tag: z.preprocess(first, tagSchema.optional()),
  status: z.preprocess(first, z.enum(MEDIA_STATUSES).default('library')),
  sort: z.preprocess(first, z.enum(MEDIA_SORTS).default('date')),
  dir: z.preprocess(first, z.enum(['asc', 'desc']).optional()),
  page: z.preprocess(first, z.coerce.number().int().min(1).max(10_000).default(1)),
  size: z.preprocess(first, z.coerce.number().int().min(1).max(100).default(MEDIA_PAGE_SIZE)),
})
export type MediaListQuery = z.infer<typeof mediaListSchema>

/** The list's question from a URL's search params. */
export function parseMediaList(params: URLSearchParams): ReturnType<typeof mediaListSchema.safeParse> {
  const raw: Record<string, string> = {}
  for (const [key, value] of params) if (value !== '') raw[key] = value
  return mediaListSchema.safeParse(raw)
}

/** Each kind as SQL over `mime`, the same split `mediaKind` makes on screen. */
export const KIND_SQL: Record<MediaKindFilter, string> = {
  image: `mime like 'image/%'`,
  video: `mime like 'video/%'`,
  document: `mime not like 'image/%' and mime not like 'video/%'`,
}

/** The natural direction of each order: newest, A to Z, largest. */
const DEFAULT_DIR: Record<MediaSort, 'asc' | 'desc'> = { date: 'desc', name: 'asc', size: 'desc' }

/** A file's name as the list sorts it: what it's called, else its address. */
const SORT_NAME = `lower(coalesce(nullif(name, ''), url))`

/** Newest first means most recently trashed, in the trash. Ties fall back to the newest upload. */
function orderBy(list: MediaListQuery, dir: 'asc' | 'desc'): string {
  if (list.sort === 'name') return `${SORT_NAME} ${dir}, created_at desc, id`
  if (list.sort === 'size') return `size_bytes ${dir} ${dir === 'asc' ? 'nulls first' : 'nulls last'}, created_at desc, id`
  return `${list.status === 'trash' ? 'deleted_at' : 'created_at'} ${dir}, id`
}

/** Collects a query's parameters and answers each one's placeholder. */
function binder(): { params: unknown[]; bind: (value: unknown) => string } {
  const params: unknown[] = []
  return {
    params,
    bind: (value) => {
      params.push(value)
      return `$${params.length}`
    },
  }
}

/** What a question selects, whichever page of it is read. */
function listWhere(list: MediaListQuery, unusedIds: readonly string[], bind: (value: unknown) => string): string {
  const where: string[] = [list.status === 'trash' ? IN_TRASH : 'deleted_at is null']
  if (list.status === 'unused') where.push(`id = any(${bind(unusedIds)}::uuid[])`)
  if (list.kind) where.push(KIND_SQL[list.kind])
  // Containment, so the GIN index on tags serves it.
  if (list.tag) where.push(`tags @> array[${bind(list.tag)}]::text[]`)
  if (list.q) {
    const needle = bind(`%${list.q.replace(/[\\%_]/g, (match) => `\\${match}`)}%`)
    // The address only stands in for a missing name, as it does on screen: a
    // stored file's address is a random id, which short searches would match.
    where.push(
      `(name ilike ${needle} or (name = '' and url ilike ${needle}) or source ilike ${needle}
        or exists (select 1 from jsonb_each_text(alt) a where a.value ilike ${needle})
        or exists (select 1 from jsonb_each_text(caption) c where c.value ilike ${needle})
        or exists (select 1 from unnest(tags) t where t ilike ${needle}))`,
    )
  }
  return where.join(' and ')
}

/**
 * The SQL for one page of the list. `unusedIds` narrows the "unused" status to
 * the files the caller found nothing needs (`unusedFiles`), which only it can
 * work out.
 */
export function mediaListSql(
  list: MediaListQuery,
  unusedIds: readonly string[] = [],
): { sql: string; params: unknown[] } {
  const { params, bind } = binder()
  const where = listWhere(list, unusedIds, bind)
  const dir = list.dir ?? DEFAULT_DIR[list.sort]
  const limit = bind(list.size)
  const offset = bind((list.page - 1) * list.size)
  return {
    sql: `select ${MEDIA_COLUMNS}, count(*) over ()::int as total
            from media
           where ${where}
           order by ${orderBy(list, dir)}
           limit ${limit} offset ${offset}`,
    params,
  }
}

/** How many files the question selects in all, for a page past the last one, which carries no count. */
export function mediaCountSql(list: MediaListQuery, unusedIds: readonly string[] = []): { sql: string; params: unknown[] } {
  const { params, bind } = binder()
  return { sql: `select count(*)::int as total from media where ${listWhere(list, unusedIds, bind)}`, params }
}

/**
 * A fingerprint of everything a save could overwrite, and of the bytes a
 * replace swaps: a save made against another fingerprint is refused. Content,
 * not a timestamp, so two quick saves can't share a version, and a change that
 * changes nothing isn't a conflict.
 */
export const MEDIA_VERSION = `md5(row(url, name, alt, caption, source, licence, tags, focal_x, focal_y, poster_id)::text)`

/** What the admin reads of a file. */
export const MEDIA_COLUMNS = `id, url, mime, width, height, size_bytes::text, alt, caption, name, source, licence,
  focal_x, focal_y, tags, poster_id, replaced_by, created_at, deleted_at, ${MEDIA_VERSION} as version`

export interface MediaRow {
  id: string
  url: string
  mime: string
  width: number | null
  height: number | null
  size_bytes: string | null
  alt: Record<string, string>
  caption: Record<string, string>
  name: string
  source: string
  licence: string
  focal_x: number | null
  focal_y: number | null
  tags: string[]
  poster_id: string | null
  replaced_by: string | null
  created_at: string
  deleted_at: string | null
  version: string
}
