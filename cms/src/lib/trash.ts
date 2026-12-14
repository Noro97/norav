import {
  getAtPath,
  getBlockDefinition,
  getCollectionDefinition,
  SOURCE_LOCALE,
  type FormField,
} from '@norav/content-schema'
import type { Queries } from './db'
import { freeSlug, likePrefix } from './duplicate'
import { pagePath } from './pages'

export const TRASH_KINDS = ['section', 'row', 'post', 'page'] as const
export type TrashKind = (typeof TRASH_KINDS)[number]

export function isTrashKind(value: string): value is TrashKind {
  return (TRASH_KINDS as readonly string[]).includes(value)
}

export interface TrashItem {
  kind: TrashKind
  id: string
  /** What it says: a section's heading, a row's title, a post's title. */
  title: string
  /** What it is: "Hero", "Projects", "Post". */
  type: string
  /** Where it goes back to: a page's path, a collection, the posts. */
  place: string
  /** The page or collection it returns to, for opening it there. */
  parent: string
  deletedAt: string
  /** False for a kind of section or collection the CMS no longer has: it can only be deleted for good. */
  restorable: boolean
  /** A page's live sections, which come back with it and stop it being deleted for good. */
  sections?: number
  /** Menu items that name a page: deleting it for good takes them out of the menu. */
  menuItems?: number
}

export type RestoreOutcome =
  | { kind: 'restored'; parent: string; note?: string }
  | { kind: 'missing' }
  | { kind: 'refused'; message: string }

/** Fields whose text names a section, first match wins. */
const HEADING_FIELDS = ['title', 'heading', 'name', 'eyebrow', 'label', 'text']

/** The first line of text a section shows, for telling two of a kind apart. */
export function sectionHeading(form: FormField[] | undefined, content: unknown): string {
  for (const field of HEADING_FIELDS) {
    const value = getAtPath(content, field)
    if (typeof value === 'string' && value.trim()) return oneLine(value)
  }
  for (const field of form ?? []) {
    if (field.control !== 'text' && field.control !== 'textarea') continue
    const value = getAtPath(content, field.field)
    if (typeof value === 'string' && value.trim()) return oneLine(value)
  }
  return ''
}

export function oneLine(text: string, max = 90): string {
  const flat = text.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
  return flat.length > max ? `${flat.slice(0, max - 1)}…` : flat
}

/** Everything removed and not yet deleted for good, the latest first. */
export async function listTrash(db: Queries): Promise<TrashItem[]> {
  const [blocks, entries, posts, pages] = await Promise.all([
    db.query<{ id: string; type: string; slug: string; content: unknown; deleted_at: string | Date }>(
      `select b.id, b.type, p.slug, t.content, b.deleted_at
         from blocks b
         join pages p on p.id = b.page_id
         left join block_translations t on t.block_id = b.id and t.locale = $1
        where b.deleted_at is not null`,
      [SOURCE_LOCALE],
    ),
    db.query<{ id: string; collection: string; slug: string; data: unknown; deleted_at: string | Date }>(
      `select e.id, e.collection, e.slug, t.data, e.deleted_at
         from entries e
         left join entry_translations t on t.entry_id = e.id and t.locale = $1
        where e.deleted_at is not null`,
      [SOURCE_LOCALE],
    ),
    db.query<{ id: string; slug: string; title: string | null; deleted_at: string | Date }>(
      `select p.id, p.slug, t.title, p.deleted_at
         from posts p
         left join post_translations t on t.post_id = p.id and t.locale = $1
        where p.deleted_at is not null`,
      [SOURCE_LOCALE],
    ),
    db.query<{ id: string; slug: string; sections: number; menu_items: number; deleted_at: string | Date }>(
      `select p.id, p.slug, p.deleted_at,
              (select count(*)::int from blocks b where b.page_id = p.id and b.deleted_at is null) as sections,
              (select count(*)::int from entries e
                where e.collection = 'navigation' and e.data ->> 'page' = p.slug and e.deleted_at is null) as menu_items
         from pages p
        where p.deleted_at is not null`,
    ),
  ])

  const items: TrashItem[] = [
    ...blocks.map((row): TrashItem => {
      const definition = getBlockDefinition(row.type)
      return {
        kind: 'section',
        id: row.id,
        title: sectionHeading(definition?.form, row.content),
        type: definition?.label ?? row.type,
        place: pagePath(row.slug),
        parent: row.slug,
        deletedAt: new Date(row.deleted_at).toISOString(),
        restorable: definition !== undefined,
      }
    }),
    ...entries.map((row): TrashItem => {
      const definition = getCollectionDefinition(row.collection)
      const title = definition ? getAtPath(row.data, definition.titleField) : undefined
      return {
        kind: 'row',
        id: row.id,
        title: typeof title === 'string' && title.trim() ? oneLine(title) : row.slug,
        type: definition?.label ?? row.collection,
        place: definition?.label ?? row.collection,
        parent: row.collection,
        deletedAt: new Date(row.deleted_at).toISOString(),
        restorable: definition !== undefined,
      }
    }),
    ...posts.map((row): TrashItem => ({
      kind: 'post',
      id: row.id,
      title: row.title?.trim() ? oneLine(row.title) : row.slug,
      type: 'Post',
      place: 'Posts',
      parent: 'posts',
      deletedAt: new Date(row.deleted_at).toISOString(),
      restorable: true,
    })),
    ...pages.map((row): TrashItem => ({
      kind: 'page',
      id: row.id,
      title: pagePath(row.slug),
      type: 'Page',
      place: 'Pages',
      parent: row.slug,
      deletedAt: new Date(row.deleted_at).toISOString(),
      restorable: true,
      sections: row.sections,
      menuItems: row.menu_items,
    })),
  ]
  return items.sort((a, b) => Date.parse(b.deletedAt) - Date.parse(a.deletedAt))
}

/**
 * Puts a removed item back where it was. A section keeps its position, so it
 * lands between the neighbours it had. What changed meanwhile is settled and
 * said: an anchor or address another item took is given up or numbered.
 */
export async function restoreFromTrash(tx: Queries, kind: TrashKind, id: string): Promise<RestoreOutcome> {
  if (kind === 'section') return restoreSection(tx, id)
  if (kind === 'row') return restoreEntry(tx, id)
  if (kind === 'page') return restorePage(tx, id)
  return restorePost(tx, id)
}

// A trashed page keeps its address (the slug is unique across live and
// trashed pages), so it always comes back where it was, with its sections.
async function restorePage(tx: Queries, id: string): Promise<RestoreOutcome> {
  const page = await tx.queryOne<{ slug: string }>(
    `update pages set deleted_at = null where id = $1 and deleted_at is not null returning slug`,
    [id],
  )
  return page ? { kind: 'restored', parent: page.slug } : { kind: 'missing' }
}

// Each restore reads its row again after taking the parent's lock: a second
// restore of the same item (a double click, a retry) that waited on the lock
// then finds it live and answers "missing", instead of settling clashes with
// the item it is restoring.
async function restoreSection(tx: Queries, id: string): Promise<RestoreOutcome> {
  const parent = await tx.queryOne<{ page_id: string }>(
    `select page_id from blocks where id = $1 and deleted_at is not null`,
    [id],
  )
  if (!parent) return { kind: 'missing' }
  await tx.query(`select id from pages where id = $1 for update`, [parent.page_id])
  const block = await tx.queryOne<{ page_id: string; slug: string; type: string; anchor_id: string | null; page_trashed: boolean }>(
    `select b.page_id, p.slug, b.type, b.anchor_id, p.deleted_at is not null as page_trashed
       from blocks b join pages p on p.id = b.page_id
      where b.id = $1 and b.page_id = $2 and b.deleted_at is not null`,
    [id, parent.page_id],
  )
  if (!block) return { kind: 'missing' }
  if (block.page_trashed) {
    return { kind: 'refused', message: `Its page ${pagePath(block.slug)} is in the Trash too. Restore the page first.` }
  }

  const definition = getBlockDefinition(block.type)
  if (!definition) return gone(block.type)
  if (definition.singleton) {
    const other = await tx.queryOne(
      `select id from blocks where page_id = $1 and type = $2 and deleted_at is null`,
      [block.page_id, block.type],
    )
    if (other) {
      return {
        kind: 'refused',
        message: `${pagePath(block.slug)} already has a “${definition.label}”, and it can only appear once. Remove that one first.`,
      }
    }
  }

  let note: string | undefined
  let anchor = block.anchor_id
  if (anchor) {
    const taken = await tx.queryOne(
      `select id from blocks where page_id = $1 and anchor_id = $2 and deleted_at is null`,
      [block.page_id, anchor],
    )
    if (taken) {
      note = `Another section on ${pagePath(block.slug)} took its anchor #${anchor}, so it came back without one.`
      anchor = null
    }
  }

  await tx.query(`update blocks set deleted_at = null, anchor_id = $2 where id = $1`, [id, anchor])
  return { kind: 'restored', parent: block.slug, note }
}

async function restoreEntry(tx: Queries, id: string): Promise<RestoreOutcome> {
  const parent = await tx.queryOne<{ collection: string }>(
    `select collection from entries where id = $1 and deleted_at is not null`,
    [id],
  )
  if (!parent) return { kind: 'missing' }
  await tx.query(`select pg_advisory_xact_lock(hashtext($1))`, [`entries:${parent.collection}`])
  const entry = await tx.queryOne<{ collection: string; slug: string }>(
    `select collection, slug from entries where id = $1 and deleted_at is not null`,
    [id],
  )
  if (!entry) return { kind: 'missing' }
  if (!getCollectionDefinition(entry.collection)) return gone(entry.collection)

  const taken = await tx.query<{ slug: string }>(
    `select slug from entries where collection = $1 and slug like $2 escape '\\' and deleted_at is null`,
    [entry.collection, likePrefix(entry.slug)],
  )
  const slug = freeSlug(entry.slug, new Set(taken.map((row) => row.slug)))
  await tx.query(`update entries set deleted_at = null, slug = $2 where id = $1`, [id, slug])
  return {
    kind: 'restored',
    parent: entry.collection,
    note: slug === entry.slug ? undefined : `Another row took its address “${entry.slug}”, so it came back as “${slug}”.`,
  }
}

// The site has nothing to draw it with, so it stays in the trash.
function gone(kind: string): RestoreOutcome {
  return {
    kind: 'refused',
    message: `“${kind}” is no longer a kind the CMS has, so it can't come back. Delete it for good, or leave it here.`,
  }
}

async function restorePost(tx: Queries, id: string): Promise<RestoreOutcome> {
  await tx.query(`select pg_advisory_xact_lock(hashtext('posts'))`)
  const post = await tx.queryOne<{ slug: string }>(`select slug from posts where id = $1 and deleted_at is not null`, [id])
  if (!post) return { kind: 'missing' }

  const taken = await tx.query<{ slug: string }>(
    `select slug from posts where slug like $1 escape '\\' and deleted_at is null`,
    [likePrefix(post.slug)],
  )
  const slug = freeSlug(post.slug, new Set(taken.map((row) => row.slug)))
  await tx.query(`update posts set deleted_at = null, slug = $2 where id = $1`, [id, slug])
  return {
    kind: 'restored',
    parent: 'posts',
    note: slug === post.slug ? undefined : `Another post took its address “${post.slug}”, so it came back as “${slug}”.`,
  }
}

const PURGE: Record<Exclude<TrashKind, 'page'>, { table: string; returning: string; unit: string }> = {
  section: { table: 'blocks', returning: 'type, page_id as parent', unit: 'block' },
  row: { table: 'entries', returning: 'slug, collection as parent', unit: 'entry' },
  post: { table: 'posts', returning: 'slug', unit: 'post' },
}

/**
 * Deletes a removed item, its translations and their reviews for good. Only what is in the
 * trash: never a live one. Returns what it was, for the audit log, which can't
 * look the row up afterwards.
 */
export async function deleteForGood(
  tx: Queries,
  kind: Exclude<TrashKind, 'page'>,
  id: string,
): Promise<Record<string, string> | null> {
  const { table, returning, unit } = PURGE[kind]
  const gone = await tx.queryOne<Record<string, string>>(
    `delete from ${table} where id = $1 and deleted_at is not null returning ${returning}`,
    [id],
  )
  if (!gone) return null
  // What its translations were reviewed against names it by id, with no key to cascade on.
  await tx.query(`delete from translation_reviews where unit_type = $1 and unit_id = $2`, [unit, id])
  return gone
}

export type PagePurgeOutcome =
  | { kind: 'deleted'; was: { slug: string; unlinked: number } }
  | { kind: 'missing' }
  | { kind: 'refused'; message: string }

/**
 * Deletes a trashed page for good, with the guards a delete always had: it
 * must hold no sections, since losing a page of work should take steps of its
 * own, and the menu items that name it go only when `unlink` says the person
 * was told. Sections removed from it earlier, and every review of it, go with it.
 */
export async function purgePage(tx: Queries, id: string, unlink: boolean): Promise<PagePurgeOutcome> {
  const page = await tx.queryOne<{ slug: string; sections: number; menu_items: number }>(
    `select p.slug,
            (select count(*)::int from blocks b where b.page_id = p.id and b.deleted_at is null) as sections,
            (select count(*)::int from entries e
              where e.collection = 'navigation' and e.data ->> 'page' = p.slug and e.deleted_at is null) as menu_items
       from pages p where p.id = $1 and p.deleted_at is not null for update`,
    [id],
  )
  if (!page) return { kind: 'missing' }
  if (page.sections > 0) {
    const sections = `${page.sections} section${page.sections === 1 ? '' : 's'}`
    return { kind: 'refused', message: `${pagePath(page.slug)} still holds ${sections}. Restore it, then move or remove them first.` }
  }
  if (page.menu_items > 0 && !unlink) {
    const items = `${page.menu_items} menu item${page.menu_items === 1 ? '' : 's'}`
    return { kind: 'refused', message: `${items} point${page.menu_items === 1 ? 's' : ''} at ${pagePath(page.slug)}. Change or remove them first.` }
  }
  const unlinked = await tx.query(
    `update entries set deleted_at = now()
      where collection = 'navigation' and data ->> 'page' = $1 and deleted_at is null returning 1`,
    [page.slug],
  )
  await tx.query(
    `delete from translation_reviews
      where (unit_type = 'seo' and unit_id = $1::uuid::text)
         or (unit_type = 'block' and unit_id in (select id::text from blocks where page_id = $1::uuid))`,
    [id],
  )
  await tx.query(`delete from pages where id = $1`, [id])
  return { kind: 'deleted', was: { slug: page.slug, unlinked: unlinked.length } }
}
