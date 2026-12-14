import { leafDifferences } from './draft-diff'
import { query, queryOne } from './db'
import { sectionState, type RevisionType } from './revisions'

/**
 * "What changed" for an audit row, read from the revisions its save kept.
 *
 * A revision is the state a save replaced. What the save left is the next
 * revision of the same thing, or the thing as it is now when there is none
 * since. Saves close together keep one revision between them, so a row inside
 * such an edit has none of its own, and the screen says so.
 */

export interface FieldChange {
  path: string
  before: string | null
  after: string | null
}

export interface ChangeGroup {
  /** "Settings", "EN", "Shared fields": which part of the thing. */
  part: string
  changes: FieldChange[]
  /** Leaves past the ones listed. */
  more: number
}

export interface AuditChanges {
  /** False when the row isn't about something revisions are kept for. */
  revisable: boolean
  groups: ChangeGroup[]
}

const REVISABLE: RevisionType[] = ['block', 'entry', 'page', 'post', 'settings']
/** A revision is written in the save's transaction, the audit row just after: never far apart. */
const LOOKBACK_SECONDS = 120
const SHOWN = 12
const PREVIEW = 160

// Timestamps are read as text: a Date keeps milliseconds, PostgreSQL keeps
// microseconds, and a revision compared with its own rounded time would count
// as the one after it.
interface AuditRow {
  id: string
  entity_type: string | null
  entity_id: string | null
  actor_id: string | null
  created_at: string
  key: string | null
}

interface RevisionRow {
  id: string
  entity_key: string | null
  locale: string | null
  data: unknown
  created_at: string
}

/** A value as one line of text, cut short. */
export function preview(value: unknown): string | null {
  if (value === undefined || value === null || value === '') return null
  const raw = typeof value === 'string' ? value : JSON.stringify(value)
  return raw.length > PREVIEW ? `${raw.slice(0, PREVIEW)}…` : raw
}

function partName(type: RevisionType, row: Pick<RevisionRow, 'entity_key' | 'locale'>): string {
  if (row.locale) return row.locale.toUpperCase()
  if (type === 'settings' || type === 'page') return 'Settings'
  return { settings: 'Section settings', data: 'Shared fields', meta: 'Post settings' }[row.entity_key ?? ''] ?? 'Fields'
}

/** The thing as it is now, in the shape its revisions keep. Undefined when it's gone. */
async function currentState(type: RevisionType, id: string | null, key: string | null, locale: string | null): Promise<unknown> {
  if (type === 'settings') {
    return (await queryOne<{ value: unknown }>(`select value from settings where key = $1`, [key]))?.value
  }
  if (!id) return undefined
  switch (type) {
    case 'block': {
      if (locale) {
        const row = await queryOne<{ content: unknown }>(
          `select content from block_translations where block_id = $1 and locale = $2`,
          [id, locale],
        )
        return row?.content
      }
      const row = await queryOne<{ settings: unknown; is_visible: boolean; anchor_id: string | null }>(
        `select settings, is_visible, anchor_id from blocks where id = $1`,
        [id],
      )
      return row && sectionState(row)
    }
    case 'entry': {
      if (locale) {
        return (await queryOne<{ data: unknown }>(`select data from entry_translations where entry_id = $1 and locale = $2`, [id, locale]))?.data
      }
      const row = await queryOne<{ data: unknown; is_visible: boolean; slug: string }>(
        `select data, is_visible, slug from entries where id = $1`,
        [id],
      )
      return row && { data: row.data, isVisible: row.is_visible, slug: row.slug }
    }
    case 'page':
      return queryOne(`select slug, status, seo from pages where id = $1`, [id])
    case 'post': {
      if (locale) {
        const row = await queryOne<{ title: string; excerpt: string; body_html: string; seo: unknown }>(
          `select title, excerpt, body_html, seo from post_translations where post_id = $1 and locale = $2`,
          [id, locale],
        )
        return row && { title: row.title, excerpt: row.excerpt, bodyHtml: row.body_html, seo: row.seo }
      }
      const row = await queryOne<{ slug: string; status: string; published_at: string | null; cover: string; tags: string[] }>(
        `select slug, status, published_at, cover, tags from posts where id = $1`,
        [id],
      )
      return (
        row && {
          slug: row.slug,
          status: row.status,
          publishedAt: row.published_at ? new Date(row.published_at).toISOString() : null,
          cover: row.cover,
          tags: row.tags,
        }
      )
    }
    default:
      return undefined
  }
}

export async function auditChanges(auditId: string): Promise<AuditChanges> {
  const row = await queryOne<AuditRow>(
    `select id::text, entity_type, entity_id::text, actor_id::text, created_at::text as created_at, diff->>'key' as key
       from audit_log where id = $1::bigint`,
    [auditId],
  )
  const type = row?.entity_type as RevisionType | undefined
  if (!row || !type || !REVISABLE.includes(type)) return { revisable: false, groups: [] }
  if (type === 'settings' ? !row.key : !row.entity_id) return { revisable: false, groups: [] }

  // The window starts after the previous row about the same thing, so a
  // revision is never claimed by two rows.
  const sameThing =
    type === 'settings'
      ? `entity_type = 'settings' and diff->>'key' = $2`
      : `entity_type = $3 and entity_id = $2::uuid`
  const previous = await queryOne<{ at: string | null }>(
    `select max(created_at)::text as at from audit_log where id < $1::bigint and ${sameThing}`,
    type === 'settings' ? [auditId, row.key] : [auditId, row.entity_id, type],
  )

  // Settings are kept by key, everything else by id.
  const target = type === 'settings' ? `entity_key = $2` : `entity_id = $2::uuid`
  const targetValue = type === 'settings' ? row.key : row.entity_id
  const revisions = await query<RevisionRow>(
    `select id::text, entity_key, locale, data, created_at::text as created_at from revisions
      where entity_type = $1 and ${target}
        and author_id is not distinct from $3::uuid
        and created_at <= $4::timestamptz
        and created_at > greatest($4::timestamptz - make_interval(secs => $5), coalesce($6::timestamptz, '-infinity'))
      order by created_at, id`,
    [type, targetValue, row.actor_id, row.created_at, LOOKBACK_SECONDS, previous?.at ?? null],
  )

  const groups: ChangeGroup[] = []
  for (const revision of revisions) {
    const next = await queryOne<{ data: unknown }>(
      `select data from revisions
        where entity_type = $1 and ${target}
          and entity_key is not distinct from $3
          and locale is not distinct from $4
          and (created_at, id) > ($5::timestamptz, $6::bigint)
        order by created_at, id
        limit 1`,
      [type, targetValue, revision.entity_key, revision.locale, revision.created_at, revision.id],
    )
    const after = next
      ? next.data
      : await currentState(type, type === 'settings' ? null : row.entity_id, type === 'settings' ? row.key : revision.entity_key, revision.locale)
    const differences = leafDifferences(revision.data, after)
    if (differences.length === 0) continue
    groups.push({
      part: partName(type, revision),
      changes: differences.slice(0, SHOWN).map((difference) => ({
        path: difference.path || '(the whole value)',
        before: preview(difference.mine),
        after: preview(difference.theirs),
      })),
      more: Math.max(0, differences.length - SHOWN),
    })
  }
  return { revisable: true, groups }
}
