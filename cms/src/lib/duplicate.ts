import { getBlockDefinition } from '@norav/content-schema'
import type { Queries } from './db'
import { placeAmong } from './positions'

/** A `like` pattern for "starts with": the value's own % and _ match only themselves. */
export function likePrefix(value: string): string {
  return `${value.replace(/[\\%_]/g, (char) => `\\${char}`)}%`
}

/** The first of `base`, `base-2`, `base-3`… that nothing in `taken` holds. */
export function freeSlug(base: string, taken: ReadonlySet<string>): string {
  let slug = base
  for (let n = 2; taken.has(slug); n += 1) slug = `${base}-${n}`
  return slug
}

/** A copy's address: the original's with "-copy", then numbered. */
export function copySlug(slug: string, taken: ReadonlySet<string>): string {
  return freeSlug(`${slug.replace(/-copy(-\d+)?$/, '')}-copy`, taken)
}

export type DuplicateOutcome =
  | { kind: 'copied'; id: string; pageSlug?: string; slug?: string }
  | { kind: 'missing'; what: string }
  | { kind: 'refused'; message: string }

interface Bounds {
  first: string | null
  last: string | null
  anchor: string | null
  next: string | null
}

/**
 * Copies a section with every translation: right below the original on its
 * own page, or at the end of another. The copy has no anchor, since two
 * sections can't answer to one, and each translation keeps its status.
 */
export async function duplicateBlock(tx: Queries, id: string, targetSlug?: string): Promise<DuplicateOutcome> {
  const source = await tx.queryOne<{ page_id: string; slug: string; type: string; is_visible: boolean; settings: unknown }>(
    `select b.page_id, p.slug, b.type, b.is_visible, b.settings
       from blocks b join pages p on p.id = b.page_id
      where b.id = $1 and b.deleted_at is null`,
    [id],
  )
  if (!source) return { kind: 'missing', what: 'Section' }

  const target = targetSlug && targetSlug !== source.slug
    ? await tx.queryOne<{ id: string; slug: string }>(`select id, slug from pages where slug = $1 and deleted_at is null`, [targetSlug])
    : { id: source.page_id, slug: source.slug }
  if (!target) return { kind: 'missing', what: 'Page' }
  const samePage = target.id === source.page_id

  // Two copies at once would land on one position; the page's row makes them queue.
  await tx.query(`select id from pages where id = $1 for update`, [target.id])

  const definition = getBlockDefinition(source.type)
  if (definition?.singleton) {
    const existing = samePage
      ? source
      : await tx.queryOne(`select id from blocks where page_id = $1 and type = $2 and deleted_at is null`, [target.id, source.type])
    if (existing) return { kind: 'refused', message: `“${definition.label}” can only appear once on a page.` }
  }

  const bounds = await tx.queryOne<Bounds>(
    `select
       (select min(blocks.position)::text from blocks where page_id = $1 and deleted_at is null) as first,
       (select max(blocks.position)::text from blocks where page_id = $1 and deleted_at is null) as last,
       (select blocks.position::text from blocks where id = $2::uuid and page_id = $1) as anchor,
       (select min(blocks.position)::text from blocks
         where page_id = $1 and deleted_at is null
           and position > (select position from blocks where id = $2::uuid)) as next`,
    [target.id, samePage ? id : null],
  )
  const position = placeAmong(bounds, samePage ? 'after' : 'end')

  const copy = await tx.queryOne<{ id: string }>(
    `insert into blocks (page_id, type, position, anchor_id, is_visible, settings)
     values ($1, $2, $3, null, $4, $5) returning id`,
    [target.id, source.type, position, source.is_visible, JSON.stringify(source.settings)],
  )
  if (!copy) throw new Error('The block copy returned no row.')
  await tx.query(
    `insert into block_translations (block_id, locale, content, status)
     select $1, locale, content, status from block_translations where block_id = $2`,
    [copy.id, id],
  )
  return { kind: 'copied', id: copy.id, pageSlug: target.slug }
}

/** Copies a collection row with every translation, right below the original, at a free address. */
export async function duplicateEntry(tx: Queries, id: string): Promise<DuplicateOutcome> {
  const source = await tx.queryOne<{ collection: string; slug: string; is_visible: boolean; data: unknown }>(
    `select collection, slug, is_visible, data from entries where id = $1 and deleted_at is null`,
    [id],
  )
  if (!source) return { kind: 'missing', what: 'Entry' }

  await tx.query(`select pg_advisory_xact_lock(hashtext($1))`, [`entries:${source.collection}`])

  const base = source.slug.replace(/-copy(-\d+)?$/, '')
  const taken = await tx.query<{ slug: string }>(
    `select slug from entries where collection = $1 and slug like $2 escape '\\' and deleted_at is null`,
    [source.collection, likePrefix(base)],
  )
  const slug = copySlug(source.slug, new Set(taken.map((row) => row.slug)))

  const bounds = await tx.queryOne<Bounds>(
    `select
       (select min(entries.position)::text from entries where collection = $1 and deleted_at is null) as first,
       (select max(entries.position)::text from entries where collection = $1 and deleted_at is null) as last,
       (select entries.position::text from entries where id = $2::uuid) as anchor,
       (select min(entries.position)::text from entries
         where collection = $1 and deleted_at is null
           and position > (select position from entries where id = $2::uuid)) as next`,
    [source.collection, id],
  )
  const position = placeAmong(bounds, 'after')

  const copy = await tx.queryOne<{ id: string }>(
    `insert into entries (collection, slug, position, is_visible, data) values ($1, $2, $3, $4, $5) returning id`,
    [source.collection, slug, position, source.is_visible, JSON.stringify(source.data)],
  )
  if (!copy) throw new Error('The entry copy returned no row.')
  await tx.query(
    `insert into entry_translations (entry_id, locale, data, status)
     select $1, locale, data, status from entry_translations where entry_id = $2`,
    [copy.id, id],
  )
  return { kind: 'copied', id: copy.id, slug }
}
