import type { PGlite } from '@electric-sql/pglite'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { migratedDatabase } from '@/test/routes'
import { describeAudit, kindOf } from '../audit-kinds'

const pg = vi.hoisted(() => ({ db: null as PGlite | null }))
vi.mock('@/lib/db', async () => (await import('@/test/pglite-db')).dbOver(() => pg.db!))

const { listAudit, readAuditRow } = await import('@/lib/audit-log')
const { auditChanges } = await import('@/lib/audit-changes')
const { recordQuietFailure } = await import('@/lib/audit')

const sql = async <T = Record<string, unknown>>(text: string, params?: unknown[]) =>
  (await pg.db!.query<T>(text, params)).rows

let owner = ''
let pageId = ''
let blockId = ''

async function row(action: string, fields: { type?: string; id?: string | null; diff?: unknown; at?: string } = {}) {
  const [inserted] = await sql<{ id: string }>(
    `insert into audit_log (actor_id, action, entity_type, entity_id, diff, created_at, ip)
     values ($1, $2, $3, $4, $5, coalesce($6::timestamptz, now()), '198.51.100.4') returning id::text`,
    [owner, action, fields.type ?? null, fields.id ?? null, fields.diff === undefined ? null : JSON.stringify(fields.diff), fields.at ?? null],
  )
  return inserted!.id
}

beforeAll(async () => {
  pg.db = await migratedDatabase()
  ;[{ id: owner }] = (await sql<{ id: string }>(
    `insert into admin_users (email, password_hash) values ('owner@b4-audit.test', 'x') returning id`,
  )) as [{ id: string }]
  ;[{ id: pageId }] = (await sql<{ id: string }>(`insert into pages (slug) values ('audit-test') returning id`)) as [{ id: string }]
  ;[{ id: blockId }] = (await sql<{ id: string }>(
    `insert into blocks (page_id, type, position) values ($1, 'hero', 1) returning id`,
    [pageId],
  )) as [{ id: string }]
})

beforeEach(async () => {
  await sql(`delete from audit_log`)
  await sql(`delete from revisions where entity_id = $1`, [blockId])
})

afterAll(async () => {
  await pg.db?.close()
})

describe('kinds and sentences', () => {
  it('files each action under content, publishing, media or sign-in', () => {
    expect(kindOf('block.update')).toBe('content')
    expect(kindOf('publication.copy')).toBe('content')
    expect(kindOf('publish.pages')).toBe('publish')
    expect(kindOf('schedule.cancel')).toBe('publish')
    expect(kindOf('media.purge.failed')).toBe('media')
    expect(kindOf('auth.2fa.enable')).toBe('auth')
    expect(kindOf('audit.failed', { action: 'media.upload' })).toBe('media')
    expect(kindOf('audit.failed', {})).toBeNull()
  })

  it('says what happened in a sentence', () => {
    expect(describeAudit('publish', { version: 48 })).toBe('Published the site as v48')
    expect(describeAudit('publication.restore', { version: 49, restoredFrom: 45 })).toBe('Restored an old version, v45 as v49')
    expect(describeAudit('auth.login.failed', { email: 'x@y.test', stage: 'password' })).toBe('A sign-in failed: wrong password for x@y.test')
    expect(describeAudit('auth.login.failed', { stage: 'code', method: 'totp' })).toBe('A sign-in failed at the code')
    expect(describeAudit('auth.session.revoke-others', { signedOut: 2 })).toBe('Signed out everywhere else, 2 sessions ended')
    expect(describeAudit('audit.failed', { action: 'block.update' })).toBe('An audit record could not be written for block.update')
    expect(describeAudit('something.new', null)).toBe('something.new')
  })
})

describe('the timeline', () => {
  it('lists newest first, a page at a time', async () => {
    for (let i = 0; i < 5; i += 1) await row('block.update', { type: 'block', id: blockId })
    const first = await listAudit({ limit: 3 })
    expect(first.entries).toHaveLength(3)
    expect(Number(first.entries[0]!.id)).toBeGreaterThan(Number(first.entries[1]!.id))
    const second = await listAudit({ limit: 3, before: first.next! })
    expect(second.entries).toHaveLength(2)
    expect(second.next).toBeNull()
  })

  it('filters by kind, by date and by item', async () => {
    await row('block.update', { type: 'block', id: blockId, at: '2026-12-01T10:00:00Z' })
    await row('page.update', { type: 'page', id: pageId, at: '2026-12-10T10:00:00Z' })
    await row('publish', { type: 'page', diff: { version: 48 }, at: '2026-12-10T11:00:00Z' })
    await row('auth.login', { type: 'session', at: '2026-12-12T10:00:00Z' })

    expect((await listAudit({ kind: 'publish' })).entries.map((entry) => entry.action)).toEqual(['publish'])
    expect((await listAudit({ kind: 'content' })).entries.map((entry) => entry.action)).toEqual(['page.update', 'block.update'])
    expect((await listAudit({ from: '2026-12-10T00:00:00Z', to: '2026-12-11T00:00:00Z' })).entries).toHaveLength(2)
    expect((await listAudit({ item: { type: 'block', id: blockId } })).entries.map((entry) => entry.action)).toEqual(['block.update'])
  })

  it('names each item and links it to where it opens', async () => {
    await row('block.update', { type: 'block', id: blockId })
    await row('publish', { type: 'page', diff: { version: 48 } })
    await row('settings.update', { type: 'settings', diff: { key: 'profile' } })
    await row('auth.session.revoke', { type: 'session', id: '00000000-0000-4000-8000-000000000001' })
    const [session, settings, publish, block] = (await listAudit({})).entries

    expect(block!.item).toMatchObject({ label: 'Hero on /audit-test', link: { kind: 'page', slug: 'audit-test' }, gone: false })
    expect(publish!.item).toMatchObject({ label: 'v48', link: { kind: 'history' } })
    expect(settings!.item).toMatchObject({ label: 'Profile', key: 'profile', link: { kind: 'profile' } })
    expect(session!.item).toMatchObject({ link: { kind: 'account' } })
    expect(block!.summary).toBe('Saved a section')
    expect(block!.kind).toBe('content')
  })

  it('shows the failed audit writes and purges B1 keeps, as problems about their item', async () => {
    await recordQuietFailure('audit.failed', { action: 'block.update', entityType: 'block', entityId: blockId, error: 'boom' })
    await recordQuietFailure('media.purge.failed', { mediaId: '00000000-0000-4000-8000-000000000002', storageKey: 'a/b.png', during: 'sweep', error: 'timeout' })
    const [purge, failed] = (await listAudit({})).entries

    expect(failed).toMatchObject({ problem: true, kind: 'content', item: { label: 'Hero on /audit-test' } })
    expect(purge).toMatchObject({ problem: true, kind: 'media', item: { label: 'b.png', gone: true } })
    expect((await listAudit({ kind: 'media' })).entries).toHaveLength(1)
    expect((await listAudit({ item: { type: 'block', id: blockId } })).entries).toHaveLength(1)
  })
})

describe('items written without an id', () => {
  it('names a reorder, a copied page, a purge of a stored file and a file in the trash', async () => {
    const [{ id: trashed }] = (await sql<{ id: string }>(
      `insert into media (storage_key, url, mime, size_bytes, name, deleted_at)
       values ('lib/trashed.png', 'https://x.test/trashed.png', 'image/png', 1, 'trashed.png', now()) returning id::text`,
    )) as [{ id: string }]
    await row('media.trash', { type: 'media', id: trashed })
    await recordQuietFailure('media.purge.failed', { storageKey: 'lib/old.png', during: 'replace', error: 'timeout' })
    await row('drafts.discard', { type: 'page', diff: { version: 47, scope: { kind: 'page', slug: 'audit-test' } } })
    await row('publication.copy', { type: 'page', diff: { version: 45, scope: { kind: 'all' } } })
    await row('entry.reorder', { type: 'entry', diff: { collection: 'projects', count: 4 } })
    const [reorder, copy, discard, purge, trash] = (await listAudit({})).entries

    expect(reorder!.item).toMatchObject({ label: 'projects', link: { kind: 'collection', key: 'projects' }, gone: false })
    expect(copy!.item).toMatchObject({ label: 'v45', link: { kind: 'history' } })
    expect(discard!.item).toMatchObject({ label: '/audit-test', link: { kind: 'page', slug: 'audit-test' }, gone: false })
    expect(purge!.item).toMatchObject({ label: 'old.png', link: { kind: 'media' } })
    expect(trash!.item).toMatchObject({ label: 'trashed.png', link: { kind: 'media', section: 'trash' }, gone: false })
  })
})

describe('what changed', () => {
  // PostgreSQL keeps microseconds and a JavaScript Date only milliseconds, so a
  // revision read back as a Date sorted after its own time and diffed against itself.
  it('finds the next revision when times carry microseconds', async () => {
    await sql(
      `insert into revisions (entity_type, entity_id, locale, data, author_id, created_at)
       values ('block', $1, 'en', '{"title":"Old"}', $2, date_trunc('second', now()) - interval '20 minutes' + interval '0.123456 seconds'),
              ('block', $1, 'en', '{"title":"New"}', $2, date_trunc('second', now()) - interval '5 minutes' + interval '0.654321 seconds')`,
      [blockId, owner],
    )
    const [stored] = await sql<{ at: string }>(`select created_at::text as at from revisions where entity_id = $1 order by created_at limit 1`, [blockId])
    expect(stored!.at).toMatch(/\.123456/)
    const saved = await row('block.update', { type: 'block', id: blockId, at: new Date(Date.now() - 20 * 60_000 + 1500).toISOString() })
    expect((await auditChanges(saved)).groups).toEqual([{ part: 'EN', changes: [{ path: 'title', before: 'Old', after: 'New' }], more: 0 }])
  })

  it('reads a save from the revision it kept, against what the next save kept', async () => {
    await sql(
      `insert into revisions (entity_type, entity_id, locale, data, author_id, created_at)
       values ('block', $1, 'en', '{"title":"Old","lede":"Same"}', $2, now() - interval '20 minutes'),
              ('block', $1, 'en', '{"title":"New","lede":"Same"}', $2, now() - interval '5 minutes')`,
      [blockId, owner],
    )
    const first = await row('block.update', { type: 'block', id: blockId, at: new Date(Date.now() - 20 * 60_000 + 500).toISOString() })
    const changes = await auditChanges(first)
    expect(changes.revisable).toBe(true)
    expect(changes.groups).toEqual([{ part: 'EN', changes: [{ path: 'title', before: 'Old', after: 'New' }], more: 0 }])
  })

  it('reads the last save against the thing as it is now', async () => {
    await sql(`insert into block_translations (block_id, locale, content) values ($1, 'ru', '{"title":"Сейчас"}')
               on conflict (block_id, locale) do update set content = excluded.content`, [blockId])
    await sql(
      `insert into revisions (entity_type, entity_id, locale, data, author_id) values ('block', $1, 'ru', '{"title":"Было"}', $2)`,
      [blockId, owner],
    )
    const saved = await row('block.update', { type: 'block', id: blockId })
    const changes = await auditChanges(saved)
    expect(changes.groups[0]).toMatchObject({ part: 'RU', changes: [{ path: 'title', before: 'Было', after: 'Сейчас' }] })
  })

  it('says when a save kept no revision, and has nothing to say about a sign-in', async () => {
    const saved = await row('block.update', { type: 'block', id: blockId })
    expect(await auditChanges(saved)).toEqual({ revisable: true, groups: [] })
    const signIn = await row('auth.login', { type: 'session' })
    expect(await auditChanges(signIn)).toEqual({ revisable: false, groups: [] })
    expect(await readAuditRow(signIn)).toMatchObject({ action: 'auth.login', ip: '198.51.100.4', actor: 'owner@b4-audit.test' })
  })
})
