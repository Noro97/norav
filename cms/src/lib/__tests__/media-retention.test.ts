import type { PGlite } from '@electric-sql/pglite'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { migratedPglite } from '@/test/pglite-db'

/**
 * The file sweep after a publish and the trash before it, on PGlite, with the
 * blob store faked: which retired files lose their bytes and when, what a
 * failed removal leaves behind, and what the trash gives back.
 */
const pg = vi.hoisted(() => ({ db: null as PGlite | null }))
const storage = vi.hoisted(() => ({ kind: 'local' as const, remove: vi.fn<(key: string) => Promise<void>>(async () => undefined) }))

vi.mock('@/lib/db', async () => (await import('@/test/pglite-db')).dbOver(() => pg.db!))
vi.mock('@/lib/storage', () => ({ getStorage: () => storage, mayRemoveFiles: () => true }))

const { deleteForever, moveToTrash, purgeOrRecord, purgeRetired, restoreFromTrash, RETAINED_PUBLICATIONS, TRASH_DAYS, unusedFiles } =
  await import('../media-retention')

const sql = async <T = Record<string, unknown>>(text: string, params?: unknown[]) =>
  (await pg.db!.query<T>(text, params)).rows

type Row = { id: string; storage_key: string; url: string }

/** A file taken out of the library `daysAgo` days ago: past the trash unless told otherwise. */
const retire = async (key: string, daysAgo = TRASH_DAYS + 1) =>
  (
    await sql<Row>(
      `insert into media (storage_key, url, mime, deleted_at) values ($1, $2, 'image/png', now() - make_interval(days => $3))
       returning id, storage_key, url`,
      [key, `https://files.test/${key}`, daysAgo],
    )
  )[0]!
const upload = async (key: string) =>
  (
    await sql<Row>(`insert into media (storage_key, url, mime) values ($1, $2, 'image/png') returning id, storage_key, url`, [
      key,
      `https://files.test/${key}`,
    ])
  )[0]!
const publishShowing = async (url: string) =>
  sql(`insert into publications (payload, locales, checksum) values ($1, array['en'], $2)`, [
    JSON.stringify({ locales: { en: { image: url } } }),
    url,
  ])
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
  // Every file an earlier test made is gone, and no publication names anything.
  await sql(`update media set purged_at = now(), deleted_at = coalesce(deleted_at, now()) where purged_at is null`)
  await sql(`update publications set payload = '{}'::jsonb`)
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

  it(`leaves a file in the trash alone for ${TRASH_DAYS} days`, async () => {
    const file = await retire('recent.png', TRASH_DAYS - 1)
    expect(await purgeRetired()).toBe(0)
    expect(storage.remove).not.toHaveBeenCalled()
    expect(await purgedAt(file.id)).toBeNull()
  })

  it(`keeps a retired file one of the last ${RETAINED_PUBLICATIONS} publications still shows`, async () => {
    const file = await retire('shown.png')
    await publishShowing(file.url)
    expect(await purgeRetired()).toBe(0)
    expect(storage.remove).not.toHaveBeenCalled()
    expect(await purgedAt(file.id)).toBeNull()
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

describe('the trash', () => {
  it('takes live files out of the library and gives them back, with no replacement left recorded', async () => {
    const file = await upload('kept.png')
    const replaced = await upload('replaced.png')
    await sql(`update media set replaced_by = $1 where id = $2`, [file.id, replaced.id])

    expect(await moveToTrash([file.id, replaced.id])).toHaveLength(2)
    expect(await moveToTrash([file.id])).toEqual([])

    expect((await restoreFromTrash([file.id, replaced.id])).sort()).toEqual([file.id, replaced.id].sort())
    const [row] = await sql<{ deleted_at: string | null; replaced_by: string | null }>(
      `select deleted_at, replaced_by from media where id = $1`,
      [replaced.id],
    )
    expect(row).toEqual({ deleted_at: null, replaced_by: null })
  })

  it('cannot restore a file past the window, or one whose bytes are gone', async () => {
    const old = await retire('old.png')
    const purged = await retire('purged.png', 1)
    await sql(`update media set purged_at = now() where id = $1`, [purged.id])
    expect(await restoreFromTrash([old.id, purged.id])).toEqual([])
  })

  it('deletes for good at once what no publication shows, and leaves the rest to the sweep', async () => {
    const spare = await retire('spare.png', 1)
    const shown = await retire('live.png', 1)
    await publishShowing(shown.url)

    expect(await deleteForever([spare.id, shown.id])).toEqual({ purged: [spare.id], pending: [shown.id] })
    expect(storage.remove).toHaveBeenCalledWith('spare.png')
    expect(storage.remove).not.toHaveBeenCalledWith('live.png')
    expect(await purgedAt(shown.id)).toBeNull()
    // Out of the trash, but kept until the site stops showing it.
    expect(await restoreFromTrash([shown.id])).toEqual([])

    await sql(`update publications set payload = '{}'::jsonb`)
    expect(await purgeRetired()).toBe(1)
    expect(await purgedAt(shown.id)).not.toBeNull()
  })
})

describe('unusedFiles', () => {
  it('lists the live files no draft and no recent publication names, and says where the rest are used', async () => {
    const spare = await upload('spare-live.png')
    const placed = await upload('placed.png')
    const shown = await upload('published.png')
    await sql(`insert into pages (slug, seo) values ('unused-check', $1)`, [JSON.stringify({ en: { ogImage: `media:${placed.id}` } })])
    await publishShowing(shown.url)

    const { ids, usage } = await unusedFiles()

    expect(ids).toContain(spare.id)
    expect(ids).not.toContain(placed.id)
    expect(ids).not.toContain(shown.id)
    expect(usage.get(placed.id)).toEqual(['unused-check · share image'])
  })
})
