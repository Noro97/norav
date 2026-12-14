import type { PGlite } from '@electric-sql/pglite'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { migratedPglite } from '@/test/pglite-db'

/**
 * The file sweep after a publish, on PGlite, with the blob store faked: which
 * retired files lose their bytes, and what a failed removal leaves behind.
 */
const pg = vi.hoisted(() => ({ db: null as PGlite | null }))
const storage = vi.hoisted(() => ({ kind: 'local' as const, remove: vi.fn<(key: string) => Promise<void>>(async () => undefined) }))

vi.mock('@/lib/db', async () => (await import('@/test/pglite-db')).dbOver(() => pg.db!))
vi.mock('@/lib/storage', () => ({ getStorage: () => storage, mayRemoveFiles: () => true }))

const { purgeOrRecord, purgeRetired, RETAINED_PUBLICATIONS } = await import('../media-retention')

const sql = async <T = Record<string, unknown>>(text: string, params?: unknown[]) =>
  (await pg.db!.query<T>(text, params)).rows

const retire = async (key: string) =>
  (
    await sql<{ id: string; storage_key: string; url: string }>(
      `insert into media (storage_key, url, mime, deleted_at) values ($1, $2, 'image/png', now())
       returning id, storage_key, url`,
      [key, `https://files.test/${key}`],
    )
  )[0]!
const purgedAt = async (id: string) =>
  (await sql<{ purged_at: string | null }>(`select purged_at from media where id = $1`, [id]))[0]!.purged_at
const failures = async () =>
  (await sql<{ diff: Record<string, unknown> }>(`select diff from audit_log where action = 'media.purge.failed' order by id`)).map(
    (row) => row.diff,
  )

beforeAll(async () => {
  pg.db = await migratedPglite()
})

beforeEach(async () => {
  storage.remove.mockReset()
  storage.remove.mockResolvedValue(undefined)
  await sql(`update media set purged_at = now() where purged_at is null`)
})

afterEach(() => {
  vi.restoreAllMocks()
})

afterAll(async () => {
  await pg.db?.close()
})

describe('purgeRetired', () => {
  it('removes the bytes of a retired file no recent publication names, and marks it purged', async () => {
    const file = await retire('gone.png')
    expect(await purgeRetired()).toBe(1)
    expect(storage.remove).toHaveBeenCalledWith('gone.png')
    expect(await purgedAt(file.id)).not.toBeNull()
  })

  it(`keeps a retired file one of the last ${RETAINED_PUBLICATIONS} publications still shows`, async () => {
    const file = await retire('shown.png')
    await sql(`insert into publications (payload, locales, checksum) values ($1, array['en'], 'shown')`, [
      JSON.stringify({ locales: { en: { image: file.url } } }),
    ])
    expect(await purgeRetired()).toBe(0)
    expect(storage.remove).not.toHaveBeenCalled()
    expect(await purgedAt(file.id)).toBeNull()
    await sql(`update media set purged_at = now() where id = $1`, [file.id])
  })

  it('keeps a file that fails to go for the next sweep, records why, and goes on to the next one', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const stuck = await retire('stuck.png')
    const next = await retire('next.png')
    storage.remove.mockImplementation(async (key: string) => {
      if (key === 'stuck.png') throw new Error('blob store said no')
    })

    expect(await purgeRetired()).toBe(1)

    expect(await purgedAt(stuck.id)).toBeNull()
    expect(await purgedAt(next.id)).not.toBeNull()
    expect(await failures()).toContainEqual({
      mediaId: stuck.id,
      storageKey: 'stuck.png',
      during: 'sweep',
      error: 'blob store said no',
    })
  })
})

describe('purgeOrRecord', () => {
  it('records a failed purge with what it was part of, and returns false instead of throwing', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const file = await retire('deleted.png')
    storage.remove.mockRejectedValue(new Error('offline'))
    await expect(purgeOrRecord(file, 'delete')).resolves.toBe(false)
    expect(await failures()).toContainEqual(expect.objectContaining({ mediaId: file.id, during: 'delete', error: 'offline' }))
  })
})
