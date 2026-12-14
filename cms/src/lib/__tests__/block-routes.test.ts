import type { PGlite } from '@electric-sql/pglite'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { adminRequest, migratedDatabase, params, read } from '@/test/routes'

/**
 * Adding, saving, moving and removing sections through the real routes, on a
 * real Postgres. Only the session is faked.
 */
const pg = vi.hoisted(() => ({ db: null as PGlite | null }))
const requireUser = vi.hoisted(() => vi.fn())

vi.mock('@/lib/db', async () => (await import('@/test/pglite-db')).dbOver(() => pg.db!))
vi.mock('@/lib/auth', () => ({ requireUser, clientIp: () => '127.0.0.1' }))

const { POST: create } = await import('@/app/api/admin/blocks/route')
const { PATCH: patch, DELETE: remove } = await import('@/app/api/admin/blocks/[id]/route')
const { POST: reorder } = await import('@/app/api/admin/blocks/reorder/route')

const sql = async <T = Record<string, unknown>>(text: string, params?: unknown[]) =>
  (await pg.db!.query<T>(text, params)).rows

const add = async (body: Record<string, unknown>) =>
  read(await create(adminRequest('/api/admin/blocks', 'POST', { pageSlug: 'a1-blocks', ...body })))
const save = async (id: string, body: Record<string, unknown>) =>
  read(await patch(adminRequest(`/api/admin/blocks/${id}`, 'PATCH', body), params({ id })))

/** The page's sections, in order, by id. */
const order = async (slug = 'a1-blocks') =>
  (
    await sql<{ id: string }>(
      `select b.id from blocks b join pages p on p.id = b.page_id
        where p.slug = $1 and b.deleted_at is null order by b.position`,
      [slug],
    )
  ).map((row) => row.id)

const translation = async (id: string, locale: string) =>
  (
    await sql<{ content: Record<string, unknown>; status: string }>(
      `select content, status from block_translations where block_id = $1 and locale = $2`,
      [id, locale],
    )
  )[0]

const version = async (id: string) => (await sql<{ version: number }>(`select version from blocks where id = $1`, [id]))[0]!.version

beforeAll(async () => {
  pg.db = await migratedDatabase()
  const [owner] = await sql<{ id: string }>(
    `insert into admin_users (email, password_hash) values ('owner@a1.test', 'x') returning id`,
  )
  requireUser.mockResolvedValue({ user: { id: owner!.id } })
})

beforeEach(async () => {
  await sql(`delete from pages where slug in ('a1-blocks', 'a1-other')`)
  await sql(`insert into pages (slug, status) values ('a1-blocks', 'published'), ('a1-other', 'published')`)
})

afterAll(async () => {
  await pg.db?.close()
})

describe('adding a section', () => {
  it('places it where it was asked for: at the end, at the start, after another', async () => {
    const first = await add({ type: 'metrics' })
    expect(first.status).toBe(201)
    const last = await add({ type: 'metrics' })
    const start = await add({ type: 'metrics', at: 'start' })
    const between = await add({ type: 'metrics', afterId: first.body.data.id })

    expect(await order()).toEqual([start.body.data.id, first.body.data.id, between.body.data.id, last.body.data.id])
    expect((await translation(first.body.data.id, 'en'))?.status).toBe('draft')
  })

  it('places the first section of an empty page, wherever it was asked for', async () => {
    const atStart = await add({ type: 'metrics', at: 'start' })
    expect(atStart.status).toBe(201)
    expect(await order()).toEqual([atStart.body.data.id])
  })

  it('refuses a second copy of a one-per-page section, and an anchor on another page', async () => {
    expect((await add({ type: 'hero' })).status).toBe(201)
    const again = await add({ type: 'hero' })
    expect(again.status).toBe(409)

    const elsewhere = await read(
      await create(adminRequest('/api/admin/blocks', 'POST', { pageSlug: 'a1-other', type: 'metrics' })),
    )
    const refused = await add({ type: 'metrics', afterId: elsewhere.body.data.id })
    expect(refused.status).toBe(404)
    expect(await order()).toHaveLength(1)
  })
})

describe('saving a section', () => {
  it('saves every language sent in one request, marks the others behind, and returns their statuses', async () => {
    const { body } = await add({ type: 'metrics' })
    const id = body.data.id
    const en = (await translation(id, 'en'))!.content

    const both = await save(id, {
      version: 1,
      translations: [
        { locale: 'en', content: { ...en, title: 'Numbers' } },
        { locale: 'ru', content: { title: 'Цифры' } },
      ],
    })
    expect(both.status).toBe(200)
    expect(both.body.data).toMatchObject({ version: 2, statuses: { en: 'ready', ru: 'ready' } })
    expect((await translation(id, 'ru'))?.content).toEqual({ title: 'Цифры' })

    const sourceOnly = await save(id, { version: 2, translations: [{ locale: 'en', content: { ...en, title: 'Figures' } }] })
    expect(sourceOnly.body.data.statuses).toEqual({ en: 'ready', ru: 'stale' })

    // The second save continues the same edit, so the text before the first is its only revision.
    const revisions = await sql<{ data: unknown }>(`select data from revisions where entity_id = $1`, [id])
    expect(revisions.map((r) => r.data)).toEqual([en])
  })

  it('refuses a save on an older version with its own code, and writes nothing', async () => {
    const { body } = await add({ type: 'metrics' })
    const id = body.data.id
    const en = (await translation(id, 'en'))!.content
    await save(id, { version: 1, isVisible: false })

    const stale = await save(id, {
      version: 1,
      isVisible: true,
      translations: [{ locale: 'en', content: { ...en, title: 'Too late' } }],
    })
    expect(stale.status).toBe(409)
    expect(stale.body.error.code).toBe('stale_version')
    expect(await version(id)).toBe(2)
    expect((await translation(id, 'en'))?.content).toEqual(en)
    expect((await sql<{ is_visible: boolean }>(`select is_visible from blocks where id = $1`, [id]))[0]!.is_visible).toBe(false)
  })

  it('checks a translation against the source text sent with it', async () => {
    const { body } = await add({ type: 'metrics' })
    const id = body.data.id
    const en = (await translation(id, 'en'))!.content

    const invalid = await save(id, {
      version: 1,
      translations: [
        { locale: 'en', content: { ...en, title: 42 } },
        { locale: 'ru', content: { title: 'Цифры' } },
      ],
    })
    expect(invalid.status).toBe(422)
    expect(invalid.body.error.fields[0].path).toMatch(/^translations\.en\./)
    expect(await version(id)).toBe(1)
  })

  it('says a section that is gone is gone, not stale', async () => {
    const { body } = await add({ type: 'metrics' })
    await remove(adminRequest(`/api/admin/blocks/${body.data.id}`, 'DELETE'), params({ id: body.data.id }))
    const gone = await save(body.data.id, { version: 1, isVisible: false })
    expect(gone.status).toBe(404)
  })
})

describe('moving and removing sections', () => {
  it('reorders a page in one request', async () => {
    const a = (await add({ type: 'metrics' })).body.data.id
    const b = (await add({ type: 'metrics' })).body.data.id
    const c = (await add({ type: 'metrics' })).body.data.id

    const response = await read(
      await reorder(adminRequest('/api/admin/blocks/reorder', 'POST', { pageSlug: 'a1-blocks', order: [c, a, b] })),
    )
    expect(response.status).toBe(200)
    expect(await order()).toEqual([c, a, b])
  })

  it('moves a section to the end of another page, with its unsaved text in the same save', async () => {
    const there = (await read(await create(adminRequest('/api/admin/blocks', 'POST', { pageSlug: 'a1-other', type: 'metrics' })))).body.data.id
    const id = (await add({ type: 'metrics' })).body.data.id
    const en = (await translation(id, 'en'))!.content

    const moved = await save(id, { version: 1, pageSlug: 'a1-other', translations: [{ locale: 'en', content: { ...en, title: 'Moved' } }] })
    expect(moved.status).toBe(200)
    expect(await order()).toEqual([])
    expect(await order('a1-other')).toEqual([there, id])
    expect((await translation(id, 'en'))?.content.title).toBe('Moved')
  })

  it('refuses a move that would put a second one-per-page section on a page, and leaves the text unsaved', async () => {
    await read(await create(adminRequest('/api/admin/blocks', 'POST', { pageSlug: 'a1-other', type: 'hero' })))
    const id = (await add({ type: 'hero' })).body.data.id
    const en = (await translation(id, 'en'))!.content

    const refused = await save(id, { version: 1, pageSlug: 'a1-other', translations: [{ locale: 'en', content: { ...en, eyebrow: 'Nope' } }] })
    expect(refused.status).toBe(409)
    expect(await order()).toEqual([id])
    expect((await translation(id, 'en'))?.content).toEqual(en)
    expect(await version(id)).toBe(1)
  })

  it('checks the anchor a section will have on the page it moves to, as a conflict and not a crash', async () => {
    const there = (await read(await create(adminRequest('/api/admin/blocks', 'POST', { pageSlug: 'a1-other', type: 'metrics', anchorId: 'numbers' })))).body.data.id
    const id = (await add({ type: 'metrics' })).body.data.id

    const clash = await save(id, { version: 1, pageSlug: 'a1-other', anchorId: 'numbers' })
    expect(clash.status).toBe(409)
    expect(await order('a1-other')).toEqual([there])

    const renamed = await save(id, { version: 1, pageSlug: 'a1-other', anchorId: 'more-numbers' })
    expect(renamed.status).toBe(200)
    expect(await order('a1-other')).toEqual([there, id])
  })

  it('refuses a new section with an anchor the page already has', async () => {
    expect((await add({ type: 'metrics', anchorId: 'figures' })).status).toBe(201)
    const again = await add({ type: 'metrics', anchorId: 'figures' })
    expect(again.status).toBe(409)
    expect(await order()).toHaveLength(1)
  })

  it('removes a section softly, keeping its rows', async () => {
    const id = (await add({ type: 'metrics' })).body.data.id
    const response = await read(await remove(adminRequest(`/api/admin/blocks/${id}`, 'DELETE'), params({ id })))
    expect(response.body.data).toEqual({ id, deleted: true })
    expect(await order()).toEqual([])
    expect(await sql(`select 1 from blocks where id = $1 and deleted_at is not null`, [id])).toHaveLength(1)

    const twice = await remove(adminRequest(`/api/admin/blocks/${id}`, 'DELETE'), params({ id }))
    expect(twice.status).toBe(404)
  })
})
