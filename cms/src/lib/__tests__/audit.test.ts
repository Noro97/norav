import { PGlite } from '@electric-sql/pglite'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { migratedPglite } from '@/test/pglite-db'

/** The audit trail on PGlite: a failed write is kept as a row of its own, and nothing throws. */
const pg = vi.hoisted(() => ({ db: null as PGlite | null }))
vi.mock('@/lib/db', async () => (await import('@/test/pglite-db')).dbOver(() => pg.db!))

const { audit, errorMessage, recordQuietFailure } = await import('../audit')

const rows = async (action: string) =>
  (
    await pg.db!.query<{ action: string; actor_id: string | null; diff: Record<string, unknown> | null }>(
      `select action, actor_id, diff from audit_log where action = $1 order by id`,
      [action],
    )
  ).rows

beforeAll(async () => {
  pg.db = await migratedPglite()
})

afterEach(() => {
  vi.restoreAllMocks()
})

afterAll(async () => {
  await pg.db?.close()
})

describe('audit', () => {
  it('writes the entry as given', async () => {
    await audit({ action: 'page.update', entityType: 'page', diff: { slug: 'home' }, ip: '127.0.0.1' })
    expect(await rows('page.update')).toEqual([{ action: 'page.update', actor_id: null, diff: { slug: 'home' } }])
  })

  it('keeps a write that fails as an audit.failed row naming the action and the reason, and does not throw', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    await expect(
      audit({ action: 'block.update', entityType: 'block', entityId: 'not-a-uuid', diff: { field: 'title' } }),
    ).resolves.toBeUndefined()

    expect(await rows('block.update')).toEqual([])
    const [failed] = await rows('audit.failed')
    expect(failed?.diff).toMatchObject({ action: 'block.update', entityType: 'block', entityId: 'not-a-uuid' })
    expect(String(failed?.diff?.error)).toMatch(/uuid/)
  })

  it('never throws, even when the database itself is gone', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const live = pg.db
    const gone = new PGlite()
    await gone.close()
    pg.db = gone
    try {
      await expect(audit({ action: 'publish' })).resolves.toBeUndefined()
      await expect(recordQuietFailure('media.purge.failed', { mediaId: null })).resolves.toBeUndefined()
    } finally {
      pg.db = live
    }
    expect(error).toHaveBeenCalledWith('[audit] could not record a failure either', 'audit.failed', expect.anything(), expect.anything())
  })
})

describe('errorMessage', () => {
  it('keeps a short message whole and cuts a long one, which may quote any value', () => {
    expect(errorMessage(new Error('boom'))).toBe('boom')
    expect(errorMessage('x'.repeat(1000))).toBe(`${'x'.repeat(300)}…`)
  })
})
