import { getBlockDefinition } from '@norav/content-schema'
import type { WorkspaceView } from './admin-route'
import { describeAudit, kindOf, KIND_PATTERNS, PROBLEM_ACTIONS, type AuditKind } from './audit-kinds'
import { query, queryOne } from './db'
import { ROOT_SLUG } from './pages'

/**
 * The audit log as the admin reads it: newest first, filtered by kind, date
 * and item, each row named in a sentence and linked to the thing it's about.
 */

export const AUDIT_PAGE = 50

/** A thing in the admin a row is about: what to call it and where it opens. */
export interface AuditItem {
  type: string
  id: string | null
  /** A setting's key, for settings rows. */
  key: string | null
  label: string
  link: WorkspaceView | null
  /** The thing was deleted since, or never existed under that id. */
  gone: boolean
}

export interface AuditEntry {
  id: string
  action: string
  kind: AuditKind | null
  summary: string
  createdAt: string
  actor: string | null
  ip: string | null
  item: AuditItem | null
  /** Something went wrong: a failed sign-in, an audit write or a file purge that failed. */
  problem: boolean
  detail: unknown
}

export interface AuditFilter {
  kind?: AuditKind
  /** ISO instant, inclusive. */
  from?: string
  /** ISO instant, exclusive. */
  to?: string
  item?: { type: string; id?: string; key?: string }
  /** The id of the last row already shown. */
  before?: string
  limit?: number
}

interface Row {
  id: string
  action: string
  diff: unknown
  ip: string | null
  created_at: string
  actor: string | null
  et: string | null
  eid: string | null
  page_slug: string | null
  block_type: string | null
  block_gone: boolean | null
  entry_collection: string | null
  entry_slug: string | null
  entry_gone: boolean | null
  post_title: string | null
  post_slug: string | null
  post_gone: boolean | null
  media_name: string | null
  media_key: string | null
  media_gone: boolean | null
}

/**
 * What each row is about, after looking through the two quiet failures: a
 * failed audit write names the thing in its detail, a failed purge names the
 * file. Ids are compared as text, since a detail's id is only a string.
 */
const ROWS = `
  with rows as (
    select a.id, a.action, a.diff, a.ip, a.created_at, a.actor_id,
      case a.action
        when 'audit.failed' then a.diff->>'entityType'
        when 'media.purge.failed' then 'media'
        else a.entity_type end as et,
      lower(case a.action
        when 'audit.failed' then nullif(a.diff->>'entityId', '')
        when 'media.purge.failed' then a.diff->>'mediaId'
        else a.entity_id::text end) as eid,
      case when a.action = 'audit.failed' then coalesce(a.diff->>'action', a.action) else a.action end as effective
    from audit_log a
  )
  select r.id::text, r.action, r.diff, host(r.ip) as ip, r.created_at, u.email as actor, r.et, r.eid,
    coalesce(p.slug, bp.slug) as page_slug,
    b.type as block_type, b.deleted_at is not null or bp.id is null as block_gone,
    e.collection as entry_collection, e.slug as entry_slug, e.deleted_at is not null as entry_gone,
    nullif(pt.title, '') as post_title, po.slug as post_slug, po.deleted_at is not null as post_gone,
    nullif(m.name, '') as media_name, m.storage_key as media_key, m.deleted_at is not null as media_gone
  from rows r
  left join admin_users u on u.id = r.actor_id
  left join blocks b on r.et = 'block' and b.id::text = r.eid
  left join pages bp on bp.id = b.page_id
  left join pages p on r.et = 'page' and p.id::text = r.eid
  left join entries e on r.et = 'entry' and e.id::text = r.eid
  left join posts po on r.et = 'post' and po.id::text = r.eid
  left join post_translations pt on pt.post_id = po.id and pt.locale = 'en'
  left join media m on r.et = 'media' and m.id::text = r.eid`

const pagePath = (slug: string) => (slug === ROOT_SLUG ? '/' : `/${slug}`)

const SETTINGS_SCREENS: Record<string, WorkspaceView> = { profile: { kind: 'profile' }, theme: { kind: 'theme' } }

function detailOf(row: Row): Record<string, unknown> {
  return row.diff && typeof row.diff === 'object' && !Array.isArray(row.diff) ? (row.diff as Record<string, unknown>) : {}
}

const text = (value: unknown) => (typeof value === 'string' && value ? value : null)

/** Names the row's item and where it opens. Null for a row about nothing in particular. */
export function itemOf(row: Row): AuditItem | null {
  const detail = detailOf(row)
  const base = { type: row.et ?? '', id: row.eid, key: null, gone: false }

  switch (row.et) {
    case 'block': {
      if (!row.block_type) return { ...base, label: 'A section since deleted for good', link: null, gone: true }
      const name = getBlockDefinition(row.block_type)?.label ?? row.block_type
      const where = row.page_slug ? ` on ${pagePath(row.page_slug)}` : ''
      const gone = Boolean(row.block_gone)
      return { ...base, label: `${name}${where}`, link: gone || !row.page_slug ? null : { kind: 'page', slug: row.page_slug }, gone }
    }
    case 'page': {
      const slug = row.page_slug ?? text(detail.pageSlug) ?? text(detail.slug) ?? scopeSlug(detail)
      if (!slug) return row.action.startsWith('publish') || row.action === 'publication.copy' ? publication(detail) : null
      const live = Boolean(row.page_slug) || (!row.eid && (row.action === 'block.reorder' || scopeSlug(detail) !== null))
      return { ...base, label: pagePath(slug), link: live ? { kind: 'page', slug } : null, gone: !live }
    }
    case 'entry': {
      const collection = text(detail.collection)
      if (!row.eid && collection) return { ...base, label: collection, link: { kind: 'collection', key: collection } }
      if (!row.entry_collection) return { ...base, label: 'A row since deleted for good', link: null, gone: true }
      const gone = Boolean(row.entry_gone)
      return {
        ...base,
        label: `${row.entry_collection} · ${row.entry_slug}`,
        link: gone ? null : { kind: 'collection', key: row.entry_collection },
        gone,
      }
    }
    case 'post': {
      const label = row.post_title ?? row.post_slug ?? text(detail.slug)
      const gone = !row.post_slug || Boolean(row.post_gone)
      return { ...base, label: label ?? 'A post', link: gone || !row.eid ? null : { kind: 'posts', id: row.eid }, gone }
    }
    case 'media': {
      const stored = text(detail.storageKey)?.split('/').pop()
      if (!row.eid) return { ...base, label: stored ?? 'Several files', link: { kind: 'media' }, gone: false }
      const name = row.media_name ?? row.media_key?.split('/').pop() ?? stored
      if (!row.media_key) return { ...base, label: name ?? 'A file', link: null, gone: true }
      const link: WorkspaceView = row.media_gone ? { kind: 'media', section: 'trash' } : { kind: 'media', id: row.eid }
      return { ...base, label: name ?? 'A file', link, gone: false }
    }
    case 'settings': {
      const key = text(detail.key)
      if (!key) return null
      return { ...base, key, label: key[0]!.toUpperCase() + key.slice(1), link: SETTINGS_SCREENS[key] ?? null }
    }
    case 'publication':
      return publication(detail)
    case 'schedule':
      return { ...base, label: 'A scheduled publish', link: { kind: 'history' } }
    case 'session':
      return { ...base, label: 'A session', link: { kind: 'account' } }
    default:
      return row.action.startsWith('auth.') ? { ...base, type: 'account', label: 'Your account', link: { kind: 'account' } } : null
  }
}

/** The page a copy or a discard was about, from its scope. */
function scopeSlug(detail: Record<string, unknown>): string | null {
  const scope = detail.scope
  if (!scope || typeof scope !== 'object') return null
  const { kind, slug } = scope as { kind?: unknown; slug?: unknown }
  return kind === 'page' ? text(slug) : null
}

function publication(detail: Record<string, unknown>): AuditItem {
  const version = typeof detail.version === 'number' ? detail.version : null
  return {
    type: 'publication',
    id: null,
    key: null,
    label: version ? `v${version}` : 'A version',
    link: { kind: 'history' },
    gone: false,
  }
}

export function toEntry(row: Row): AuditEntry {
  return {
    id: row.id,
    action: row.action,
    kind: kindOf(row.action, row.diff),
    summary: describeAudit(row.action, row.diff),
    createdAt: new Date(row.created_at).toISOString(),
    actor: row.actor,
    ip: row.ip,
    item: itemOf(row),
    problem: PROBLEM_ACTIONS.includes(row.action),
    detail: row.diff,
  }
}

/** The WHERE clause and its parameters for a filter. Kept apart so a test can read it. */
export function filterClause(filter: AuditFilter): { where: string; params: unknown[] } {
  const params: unknown[] = []
  const clauses: string[] = []
  const add = (value: unknown) => {
    params.push(value)
    return `$${params.length}`
  }

  if (filter.kind) clauses.push(`r.effective like any(${add(KIND_PATTERNS[filter.kind])}::text[])`)
  if (filter.from) clauses.push(`r.created_at >= ${add(filter.from)}::timestamptz`)
  if (filter.to) clauses.push(`r.created_at < ${add(filter.to)}::timestamptz`)
  if (filter.item) {
    clauses.push(`r.et = ${add(filter.item.type)}`)
    if (filter.item.id) clauses.push(`r.eid = ${add(filter.item.id.toLowerCase())}`)
    if (filter.item.key) clauses.push(`r.diff->>'key' = ${add(filter.item.key)}`)
  }
  if (filter.before) clauses.push(`r.id < ${add(filter.before)}::bigint`)
  return { where: clauses.length ? `where ${clauses.join(' and ')}` : '', params }
}

export async function listAudit(filter: AuditFilter): Promise<{ entries: AuditEntry[]; next: string | null }> {
  const limit = Math.min(filter.limit ?? AUDIT_PAGE, 200)
  const { where, params } = filterClause(filter)
  const rows = await query<Row>(`${ROWS} ${where} order by r.id desc limit ${limit + 1}`, params)
  const entries = rows.slice(0, limit).map(toEntry)
  return { entries, next: rows.length > limit ? entries[entries.length - 1]!.id : null }
}

export async function readAuditRow(id: string): Promise<AuditEntry | null> {
  const row = await queryOne<Row>(`${ROWS} where r.id = $1::bigint`, [id])
  return row ? toEntry(row) : null
}

