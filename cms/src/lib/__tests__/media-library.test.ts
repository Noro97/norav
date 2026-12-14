import type { PGlite } from '@electric-sql/pglite'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { migratedPglite } from '@/test/pglite-db'

/**
 * The library on PGlite: describing a file and the conflict check that guards
 * it, tags on many files, the list's search, filters, order and pages, what
 * names a file, and a replacement's old bytes.
 */
const pg = vi.hoisted(() => ({ db: null as PGlite | null }))

vi.mock('@/lib/db', async () => (await import('@/test/pglite-db')).dbOver(() => pg.db!))
vi.mock('@/lib/storage', () => ({ getStorage: () => ({ kind: 'local', remove: async () => undefined }), mayRemoveFiles: () => true }))

const { describeFile, retagFiles } = await import('../media-describe')
const { MEDIA_VERSION, mediaCountSql, mediaListSql, parseMediaList } = await import('../media-query')
const { findUsage } = await import('../content-references')
const { swapFile, findLiveFile } = await import('../media-library')

const sql = async <T = Record<string, unknown>>(text: string, params?: unknown[]) =>
  (await pg.db!.query<T>(text, params)).rows

let seq = 0
const add = async (fields: { mime?: string; name?: string; alt?: object; tags?: string[]; size?: number; url?: string } = {}) => {
  const key = `file-${++seq}`
  const [row] = await sql<{ id: string; url: string; version: string }>(
    `insert into media (storage_key, url, mime, name, alt, tags, size_bytes)
     values ($1, $2, $3, $4, $5, $6, $7) returning id, url, ${MEDIA_VERSION} as version`,
    [
      key,
      fields.url ?? `https://files.test/${key}.png`,
      fields.mime ?? 'image/png',
      fields.name ?? '',
      JSON.stringify(fields.alt ?? {}),
      fields.tags ?? [],
      fields.size ?? 1000,
    ],
  )
  return row!
}

const list = async (params: Record<string, string>, unused: string[] = []) => {
  const parsed = parseMediaList(new URLSearchParams(params))
  if (!parsed.success) throw new Error(parsed.error.message)
  const { sql: text, params: values } = mediaListSql(parsed.data, unused)
  return sql<{ id: string; total: number }>(text, values)
}

beforeAll(async () => {
  pg.db = await migratedPglite()
})

beforeEach(async () => {
  await sql(`update media set deleted_at = now(), purged_at = now() where deleted_at is null`)
})

afterAll(async () => {
  await pg.db?.close()
})

describe('describeFile', () => {
  it('saves the description, merging each language over the last and dropping emptied ones', async () => {
    const file = await add({ alt: { en: 'Old words', ru: 'Старое' } })
    const result = await describeFile(file.id, {
      version: file.version,
      name: 'Hero',
      alt: { en: 'A desk by a window', ru: '' },
      source: 'Own photo',
      licence: 'CC BY 4.0',
      tags: ['hero', 'hero', 'home'],
      focal: { x: 0.3, y: 0.6 },
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.file).toMatchObject({
      name: 'Hero',
      alt: { en: 'A desk by a window' },
      source: 'Own photo',
      licence: 'CC BY 4.0',
      tags: ['hero', 'home'],
    })
    expect(result.file.focal_x).toBeCloseTo(0.3)
    expect(result.file.version).not.toBe(file.version)
  })

  it('refuses a save made against an older version of the file', async () => {
    const file = await add()
    const first = await describeFile(file.id, { version: file.version, name: 'First' })
    expect(first.ok).toBe(true)
    expect(await describeFile(file.id, { version: file.version, name: 'Second' })).toMatchObject({ ok: false, status: 409 })
    // A bulk retag or a replace changes the version too.
    const current = first.ok ? first.file.version : ''
    await retagFiles([file.id], ['moved'], [])
    expect(await describeFile(file.id, { version: current, name: 'Third' })).toMatchObject({ ok: false, status: 409 })
  })

  it('gives a focal point only to an image, and a poster only to a video, from the library images', async () => {
    const clip = await add({ mime: 'video/mp4' })
    const still = await add()
    const doc = await add({ mime: 'application/pdf' })

    expect(await describeFile(doc.id, { version: doc.version, focal: { x: 0.5, y: 0.5 } })).toMatchObject({ ok: false, status: 422 })
    expect(await describeFile(still.id, { version: still.version, posterId: clip.id })).toMatchObject({ ok: false, path: 'posterId' })
    expect(await describeFile(clip.id, { version: clip.version, posterId: doc.id })).toMatchObject({ ok: false, path: 'posterId' })
    expect(await describeFile(clip.id, { version: clip.version, posterId: still.id })).toMatchObject({
      ok: true,
      file: { poster_id: still.id },
    })
  })

  it('finds no file in the trash', async () => {
    const file = await add()
    await sql(`update media set deleted_at = now() where id = $1`, [file.id])
    expect(await describeFile(file.id, { version: file.version, name: 'x' })).toMatchObject({ ok: false, status: 404 })
  })
})

describe('retagFiles', () => {
  it('adds and takes off tags on many files, keeping their order, and skips a file that would pass 20', async () => {
    const a = await add({ tags: ['old', 'keep'] })
    const b = await add({ tags: [] })
    const full = await add({ tags: Array.from({ length: 20 }, (_, i) => `t${i}`) })

    const changed = await retagFiles([a.id, b.id, full.id], ['new', 'keep'], ['old'])

    expect(changed.sort()).toEqual([a.id, b.id].sort())
    const tags = await sql<{ id: string; tags: string[] }>(`select id, tags from media where id = any($1::uuid[])`, [[a.id, b.id, full.id]])
    expect(Object.fromEntries(tags.map((row) => [row.id, row.tags]))).toEqual({
      [a.id]: ['keep', 'new'],
      [b.id]: ['new', 'keep'],
      [full.id]: Array.from({ length: 20 }, (_, i) => `t${i}`),
    })
  })
})

describe('the list', () => {
  it('searches names, alt text, captions, sources and tags, as typed and with wildcards taken literally', async () => {
    const named = await add({ name: 'Studio portrait' })
    const alted = await add({ alt: { ru: 'Портрет у окна' } })
    const tagged = await add({ tags: ['portrait'] })
    const percent = await add({ name: '100% crop' })
    await add({ name: 'Diagram' })

    expect((await list({ q: 'portrait' })).map((row) => row.id).sort()).toEqual([named.id, tagged.id].sort())
    expect((await list({ q: 'портрет' })).map((row) => row.id)).toEqual([alted.id])
    expect((await list({ q: '100%' })).map((row) => row.id)).toEqual([percent.id])
    expect(await list({ q: '%' })).toHaveLength(1)
  })

  it("matches a file's address only when it has no name, since a stored address is a random id", async () => {
    const unnamed = await add({ url: 'https://files.test/3d-cafe.png' })
    await add({ name: 'Menu', url: 'https://files.test/3d-cafe-menu.png' })

    expect((await list({ q: 'cafe' })).map((row) => row.id)).toEqual([unnamed.id])
  })

  it('counts every file a question selects, for a page past the last one', async () => {
    await add({ name: 'one', tags: ['print'] })
    await add({ name: 'two', tags: ['print'] })
    const parsed = parseMediaList(new URLSearchParams({ tag: 'print', size: '2', page: '5' }))
    if (!parsed.success) throw new Error(parsed.error.message)

    expect(await list({ tag: 'print', size: '2', page: '5' })).toEqual([])
    const { sql: text, params } = mediaCountSql(parsed.data)
    expect((await sql<{ total: number }>(text, params))[0]!.total).toBe(2)
  })

  it('filters by kind and tag, orders by name or size, and pages with the whole count on each row', async () => {
    const b = await add({ name: 'b', size: 30 })
    const a = await add({ name: 'A', size: 10, tags: ['home'] })
    const c = await add({ name: 'c', size: 20, tags: ['home'] })
    const clip = await add({ mime: 'video/mp4', name: 'clip' })

    expect((await list({ kind: 'video' })).map((row) => row.id)).toEqual([clip.id])
    expect((await list({ tag: 'Home', sort: 'name' })).map((row) => row.id)).toEqual([a.id, c.id])
    expect((await list({ kind: 'image', sort: 'size' })).map((row) => row.id)).toEqual([b.id, c.id, a.id])
    const second = await list({ kind: 'image', sort: 'name', size: '2', page: '2' })
    expect(second.map((row) => row.id)).toEqual([c.id])
    expect(second[0]!.total).toBe(3)
  })

  it('shows the trash apart from the library, and the unused files only when named', async () => {
    const live = await add()
    const trashed = await add()
    await sql(`update media set deleted_at = now() where id = $1`, [trashed.id])

    expect((await list({})).map((row) => row.id)).toEqual([live.id])
    expect((await list({ status: 'trash' })).map((row) => row.id)).toContain(trashed.id)
    expect(await list({ status: 'unused' })).toEqual([])
    expect((await list({ status: 'unused' }, [live.id])).map((row) => row.id)).toEqual([live.id])
  })

  it('refuses a question it does not know', () => {
    expect(parseMediaList(new URLSearchParams({ sort: 'colour' })).success).toBe(false)
    expect(parseMediaList(new URLSearchParams({ size: '1000' })).success).toBe(false)
  })
})

describe('findUsage', () => {
  it("finds a page's share image and the profile portrait, by reference or by address", async () => {
    const share = await add()
    const portrait = await add({ url: 'https://files.test/portrait.jpg' })
    await sql(`insert into pages (slug, seo) values ('usage-check', $1)`, [JSON.stringify({ ru: { ogImage: `media:${share.id}` } })])
    await sql(`insert into settings (key, value) values ('profile', $1) on conflict (key) do update set value = excluded.value`, [
      JSON.stringify({ photo: portrait.url }),
    ])

    const usage = await findUsage([share, portrait])

    expect(usage.get(share.id)).toEqual(['usage-check · share image'])
    expect(usage.get(portrait.id)).toEqual(['settings · profile'])
  })

  it("counts a picture a video shows as its poster, while the video is in the library", async () => {
    const still = await add({ name: 'Still' })
    const clip = await add({ mime: 'video/mp4', name: 'Demo clip' })
    await sql(`update media set poster_id = $1 where id = $2`, [still.id, clip.id])

    expect((await findUsage([still])).get(still.id)).toEqual(['library · poster of Demo clip'])
    await sql(`update media set deleted_at = now() where id = $1`, [clip.id])
    expect((await findUsage([still])).has(still.id)).toBe(false)
  })
})

describe('swapFile', () => {
  it('keeps the entry and its references, resets the focal point, and keeps the old bytes in the trash', async () => {
    const file = await add({ name: 'Hero', tags: ['home'] })
    await sql(`update media set focal_x = 0.2, focal_y = 0.2 where id = $1`, [file.id])
    await sql(`insert into settings (key, value) values ('swap-check', $1)`, [JSON.stringify({ image: file.url })])
    const existing = (await findLiveFile(file.id))!

    const moved = await swapFile(file.id, {
      key: 'swapped.png',
      url: 'https://files.test/swapped.png',
      mime: 'image/png',
      width: 10,
      height: 10,
      bytes: 99,
    })

    expect('repointed' in moved && moved.repointed).toBeGreaterThanOrEqual(1)
    const [entry] = await sql<{ url: string; focal_x: number | null; name: string }>(`select url, focal_x, name from media where id = $1`, [
      file.id,
    ])
    expect(entry).toEqual({ url: 'https://files.test/swapped.png', focal_x: null, name: 'Hero' })
    const [setting] = await sql<{ value: { image: string } }>(`select value from settings where key = 'swap-check'`)
    expect(setting!.value.image).toBe('https://files.test/swapped.png')
    const [old] = await sql<{ url: string; name: string; tags: string[]; deleted_at: string | null }>(
      `select url, name, tags, deleted_at from media where replaced_by = $1`,
      [file.id],
    )
    expect(old).toMatchObject({ url: existing.url, name: 'Hero', tags: ['home'] })
    expect(old!.deleted_at).not.toBeNull()
  })

  const upload = (mime: string) => ({ key: `swap-${++seq}`, url: `https://files.test/swap-${seq}`, mime, width: 1, height: 1, bytes: 1 })

  it("keeps a video's poster a picture, and drops a poster from a file that stops being a video", async () => {
    const still = await add({ name: 'Still' })
    const clip = await add({ mime: 'video/mp4', name: 'Demo clip' })
    await sql(`update media set poster_id = $1 where id = $2`, [still.id, clip.id])

    const refused = await swapFile(still.id, upload('video/mp4'))
    expect(refused).toMatchObject({ code: 'poster_in_use' })
    expect(refused).toHaveProperty('message', expect.stringContaining('Demo clip'))
    expect((await sql<{ url: string }>(`select url from media where id = $1`, [still.id]))[0]!.url).toBe(still.url)

    await swapFile(clip.id, upload('image/png'))
    expect((await sql<{ poster_id: string | null }>(`select poster_id from media where id = $1`, [clip.id]))[0]!.poster_id).toBeNull()
  })

  it('refuses a file that left the library meanwhile', async () => {
    const gone = await add()
    await sql(`update media set deleted_at = now() where id = $1`, [gone.id])

    expect(await swapFile(gone.id, upload('image/png'))).toMatchObject({ code: 'not_found' })
  })
})
