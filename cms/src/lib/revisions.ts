import { canonical } from './publish'
import { query, type Queries } from './db'

/**
 * What a thing looked like before a save, kept so it can be read, compared
 * and put back into its form.
 *
 * A revision is the state until `created_at`: each save keeps what it replaced.
 * Saves by one person on one thing close together are one edit, and keep one
 * revision, the state before the first of them. Without that an autosave every
 * few seconds would bury yesterday's text under a hundred of this minute's.
 */

export type RevisionType = 'block' | 'entry' | 'page' | 'settings' | 'post'

/** Which revisions belong together: one thing, and one part of it. */
export interface RevisionTarget {
  type: RevisionType
  /** The row's id. Settings are keyed by `key` instead. */
  id?: string | null
  /**
   * The part of the row: a setting's key, or `settings` for a section's
   * settings and visibility, `data` for a row's shared fields, `meta` for a
   * post's slug, date and cover. Null for a translation's text.
   */
  key?: string | null
  /** The language of a translation's text. Null for anything every language shares. */
  locale?: string | null
}

export interface Revision {
  id: string
  data: unknown
  /** When a save replaced it. */
  replacedAt: string
  /** Who saved over it. Null for a script, or a user since removed. */
  replacedBy: string | null
}

/** A section's own fields, kept under the key `settings`: everything but its text. */
export interface SectionRow {
  settings: unknown
  is_visible: boolean
  anchor_id: string | null
}

export const sectionState = (row: SectionRow) => ({
  settings: row.settings,
  isVisible: row.is_visible,
  anchorId: row.anchor_id,
})

/** Saves by the same person on the same thing within this long count as one edit. */
export const MERGE_WINDOW_MINUTES = 10
const LISTED = 30

/**
 * Keeps `before` as a revision of `target`, unless the save changes nothing or
 * continues an edit the same person started within the merge window.
 * `db` is the save's transaction, so the revision lands with the save or not at all.
 */
export async function keepRevision(
  db: Queries,
  target: RevisionTarget,
  change: {
    before: unknown
    after: unknown
    authorId: string | null
    /** False keeps a revision even inside an edit: a copy over the drafts replaces work nothing else holds. */
    merge?: boolean
  },
): Promise<boolean> {
  if (change.before === undefined || change.before === null) return false
  if (canonical(change.before) === canonical(change.after)) return false

  const recent =
    change.merge === false
      ? null
      : await db.queryOne<{ id: string }>(
          `select id::text from revisions
            where entity_type = $1
              and entity_id is not distinct from $2::uuid
              and entity_key is not distinct from $3
              and locale is not distinct from $4
              and author_id is not distinct from $5::uuid
              and created_at > now() - make_interval(mins => $6)
            order by created_at desc, id desc
            limit 1`,
          [target.type, target.id ?? null, target.key ?? null, target.locale ?? null, change.authorId, MERGE_WINDOW_MINUTES],
        )
  if (recent) return false

  await db.query(
    `insert into revisions (entity_type, entity_id, entity_key, locale, data, author_id)
     values ($1, $2, $3, $4, $5, $6)`,
    [
      target.type,
      target.id ?? null,
      target.key ?? null,
      target.locale ?? null,
      JSON.stringify(change.before),
      change.authorId,
    ],
  )
  return true
}

/** One thing's revisions, newest first. */
export async function listRevisions(target: RevisionTarget, db: Pick<Queries, 'query'> = { query }): Promise<Revision[]> {
  return db.query<Revision>(
    `select r.id::text, r.data, r.created_at as "replacedAt", u.email as "replacedBy"
       from revisions r
       left join admin_users u on u.id = r.author_id
      where r.entity_type = $1
        and r.entity_id is not distinct from $2::uuid
        and r.entity_key is not distinct from $3
        and r.locale is not distinct from $4
      order by r.created_at desc, r.id desc
      limit $5`,
    [target.type, target.id ?? null, target.key ?? null, target.locale ?? null, LISTED],
  )
}
