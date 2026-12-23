import type { PGlite } from '@electric-sql/pglite'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { adminRequest, migratedDatabase, params, read } from '@/test/routes'

/**
 * Pages, collection rows, posts and settings through the real routes, on a
 * real Postgres. Only the session is faked.
 */
const pg = vi.hoisted(() => ({ db: null as PGlite | null }))
const requireUser = vi.hoisted(() => vi.fn())

vi.mock('@/lib/db', async () => (await import('@/test/pglite-db')).dbOver(() => pg.db!))
vi.mock('@/lib/auth', () => ({ requireUser, clientIp: () => '127.0.0.1' }))

const pages = await import('@/app/api/admin/pages/route')
const page = await import('@/app/api/admin/pages/[...slug]/route')
const entries = await import('@/app/api/admin/entries/route')
const entry = await import('@/app/api/admin/entries/[id]/route')
const reorderEntries = await import('@/app/api/admin/entries/reorder/route')
const posts = await import('@/app/api/admin/posts/route')
const post = await import('@/app/api/admin/posts/[id]/route')
const setting = await import('@/app/api/admin/settings/[key]/route')
const { POST: addBlock } = await import('@/app/api/admin/blocks/route')

const sql = async <T = Record<string, unknown>>(text: string, params?: unknown[]) =>
  (await pg.db!.query<T>(text, params)).rows

const slugParams = (slug: string) => params({ slug: slug.split('/') })

beforeAll(async () => {
  pg.db = await migratedDatabase()
  const [owner] = await sql<{ id: string }>(
    `insert into admin_users (email, password_hash) values ('owner@a1.test', 'x') returning id`,
  )
  requireUser.mockResolvedValue({ user: { id: owner!.id } })
})

afterAll(async () => {
  await pg.db?.close()
})

describe('pages', () => {
  beforeEach(async () => {
    await sql(`delete from entries where collection = 'navigation' and data ->> 'page' like 'a1-%'`)
    await sql(`delete from pages where slug like 'a1-%'`)
  })

  const menuItem = (pageSlug: string, slug: string) =>
    sql(`insert into entries (collection, slug, position, data) values ('navigation', $1, 9000, $2)`, [
      slug,
      JSON.stringify({ page: pageSlug, external: '' }),
    ])

  it('creates a page once, and refuses the same address twice', async () => {
    const created = await read(await pages.POST(adminRequest('/api/admin/pages', 'POST', { slug: 'a1-new' })))
    expect(created.status).toBe(201)
    expect(created.body.data.page).toMatchObject({ slug: 'a1-new', status: 'published', blocks: 0 })

    const again = await read(await pages.POST(adminRequest('/api/admin/pages', 'POST', { slug: 'a1-new' })))
    expect(again.status).toBe(409)
    const bad = await read(await pages.POST(adminRequest('/api/admin/pages', 'POST', { slug: 'A1 New' })))
    expect(bad.status).toBe(422)
  })

  it('renames a page and points the menu items that named it at the new address', async () => {
    await sql(`insert into pages (slug) values ('a1-old')`)
    await menuItem('a1-old', 'a1-old-link')

    const renamed = await read(
      await page.PATCH(adminRequest('/api/admin/pages/a1-old', 'PATCH', { slug: 'a1-renamed' }), slugParams('a1-old')),
    )
    expect(renamed.status).toBe(200)
    expect(renamed.body.data.page.slug).toBe('a1-renamed')
    const [link] = await sql<{ page: string }>(`select data ->> 'page' as page from entries where slug = 'a1-old-link'`)
    expect(link?.page).toBe('a1-renamed')
  })

  it('refuses to rename onto an address that is taken', async () => {
    await sql(`insert into pages (slug) values ('a1-one'), ('a1-two')`)
    const taken = await read(
      await page.PATCH(adminRequest('/api/admin/pages/a1-one', 'PATCH', { slug: 'a1-two' }), slugParams('a1-one')),
    )
    expect(taken.status).toBe(409)
  })

  it('moves a page to the trash with its sections, and keeps the menu items that link to it', async () => {
    await sql(`insert into pages (slug) values ('a1-held')`)
    await read(await addBlock(adminRequest('/api/admin/blocks', 'POST', { pageSlug: 'a1-held', type: 'metrics' })))
    await menuItem('a1-held', 'a1-held-link')

    const trashed = await read(await page.DELETE(adminRequest('/api/admin/pages/a1-held', 'DELETE'), slugParams('a1-held')))
    expect(trashed.status).toBe(200)
    expect(trashed.body.data).toMatchObject({ trashed: 'a1-held', sections: 1 })
    expect(await sql(`select 1 from pages where slug = 'a1-held' and deleted_at is not null`)).toHaveLength(1)
    expect(await sql(`select 1 from entries where slug = 'a1-held-link' and deleted_at is null`)).toHaveLength(1)

    const listed = await read(await pages.GET(adminRequest('/api/admin/pages')))
    expect(listed.body.data.pages.map((row: { slug: string }) => row.slug)).not.toContain('a1-held')
    const opened = await page.GET(adminRequest('/api/admin/pages/a1-held'), slugParams('a1-held'))
    expect(opened.status).toBe(404)
  })

  it('keeps the front page and the footer’s page out of the trash', async () => {
    for (const slug of ['home', 'site']) {
      const refused = await page.DELETE(adminRequest(`/api/admin/pages/${slug}`, 'DELETE'), slugParams(slug))
      expect(refused.status).toBe(422)
    }
  })
})

describe('collection rows', () => {
  const addRow = async (afterId?: string) =>
    read(await entries.POST(adminRequest('/api/admin/entries', 'POST', { collection: 'navigation', afterId: afterId ?? null })))
  const saveRow = async (id: string, body: Record<string, unknown>) =>
    read(await entry.PATCH(adminRequest(`/api/admin/entries/${id}`, 'PATCH', body), params({ id })))
  const order = async () =>
    (await sql<{ id: string }>(`select id from entries where collection = 'navigation' and deleted_at is null order by position`)).map(
      (row) => row.id,
    )

  beforeEach(async () => {
    await sql(`delete from entries where collection = 'navigation' and slug like 'new-item%'`)
  })

  it('adds rows with addresses of their own, after the one asked for', async () => {
    const first = await addRow()
    const second = await addRow()
    expect(first.status).toBe(201)
    expect(first.body.data.slug).not.toBe(second.body.data.slug)

    const between = await addRow(first.body.data.id)
    const ids = await order()
    expect(ids.indexOf(between.body.data.id)).toBe(ids.indexOf(first.body.data.id) + 1)

    const missing = await addRow('00000000-0000-4000-8000-000000000000')
    expect(missing.status).toBe(404)
  })

  it('saves every dirty language at once and refuses an older version', async () => {
    const { body } = await addRow()
    const id = body.data.id

    const saved = await saveRow(id, {
      version: 1,
      data: { page: 'home', external: '' },
      translations: [
        { locale: 'en', content: { label: 'Home' } },
        { locale: 'ru', content: { label: 'Главная' } },
      ],
    })
    expect(saved.status).toBe(200)
    expect(saved.body.data).toMatchObject({ version: 2, statuses: { en: 'ready', ru: 'ready' } })

    const stale = await saveRow(id, { version: 1, translations: [{ locale: 'en', content: { label: 'Late' } }] })
    expect(stale.status).toBe(409)
    expect(stale.body.error.code).toBe('stale_version')
    const [en] = await sql<{ label: string }>(`select data ->> 'label' as label from entry_translations where entry_id = $1 and locale = 'en'`, [id])
    expect(en?.label).toBe('Home')
  })

  it('refuses an address another row has, as a conflict and not a crash', async () => {
    const one = (await addRow()).body.data
    const two = (await addRow()).body.data
    const taken = await saveRow(two.id, { version: 1, slug: one.slug })
    expect(taken.status).toBe(409)
    expect(taken.body.error.code).toBe('conflict')
  })

  it('reorders and removes rows', async () => {
    const a = (await addRow()).body.data.id
    const b = (await addRow()).body.data.id
    const all = await order()
    const reordered = [...all.filter((id) => id !== b && id !== a), b, a]
    const response = await reorderEntries.POST(
      adminRequest('/api/admin/entries/reorder', 'POST', { collection: 'navigation', order: reordered }),
    )
    expect(response.status).toBe(200)
    expect((await order()).slice(-2)).toEqual([b, a])

    await entry.DELETE(adminRequest(`/api/admin/entries/${a}`, 'DELETE'), params({ id: a }))
    expect(await order()).not.toContain(a)
  })
})

describe('posts', () => {
  const start = async (title: string) => read(await posts.POST(adminRequest('/api/admin/posts', 'POST', { title })))
  const savePost = async (id: string, body: Record<string, unknown>) =>
    read(await post.PATCH(adminRequest(`/api/admin/posts/${id}`, 'PATCH', body), params({ id })))

  it('saves the fields and the copy together, and refuses an older version', async () => {
    const id = (await start('A1 first draft')).body.data.id
    const saved = await savePost(id, { version: 1, locale: 'en', title: 'A1 first', status: 'published' })
    expect(saved.status).toBe(200)
    expect(saved.body.data.post).toMatchObject({ version: 2, status: 'published' })
    expect(saved.body.data.post.publishedAt).toBeTruthy()

    const stale = await savePost(id, { version: 1, locale: 'en', title: 'Overwritten' })
    expect(stale.status).toBe(409)
    expect(stale.body.error.code).toBe('stale_version')
    const [copy] = await sql<{ title: string }>(`select title from post_translations where post_id = $1`, [id])
    expect(copy?.title).toBe('A1 first')
  })

  it('refuses an address another post has, and writes none of the save', async () => {
    const one = (await start('A1 taken address')).body.data
    const two = (await start('A1 another')).body.data
    const taken = await savePost(two.id, { version: 1, slug: one.slug, locale: 'en', title: 'Changed' })
    expect(taken.status).toBe(409)
    const [row] = await sql<{ version: number }>(`select version from posts where id = $1`, [two.id])
    expect(row?.version).toBe(1)
  })
})

describe('settings', () => {
  const get = async (key: string) => read(await setting.GET(adminRequest(`/api/admin/settings/${key}`), params({ key })))
  const put = async (key: string, body: unknown) =>
    read(await setting.PUT(adminRequest(`/api/admin/settings/${key}`, 'PUT', body), params({ key })))

  it('saves a setting that has no row yet once, then only on the version it read', async () => {
    // The theme has no row until its first save: the site paints the default.
    const fresh = await get('theme')
    expect(fresh.status).toBe(200)
    expect(fresh.body.data.version).toBeNull()
    const theme = fresh.body.data.value

    const first = await put('theme', { version: null, value: { ...theme, accent: '#111111' } })
    expect(first.status).toBe(200)
    const version = first.body.data.version
    expect(typeof version).toBe('string')

    // A second tab that also opened it empty is now behind.
    const twin = await put('theme', { version: null, value: { ...theme, accent: '#222222' } })
    expect(twin.status).toBe(409)
    expect(twin.body.error.code).toBe('stale_version')

    const read1 = await get('theme')
    expect(read1.body.data).toMatchObject({ version, value: { accent: '#111111' } })

    const saved = await put('theme', { version, value: { ...theme, accent: '#123456' } })
    expect(saved.status).toBe(200)
    expect(saved.body.data.version).not.toBe(version)

    const stale = await put('theme', { version, value: { ...theme, accent: '#654321' } })
    expect(stale.status).toBe(409)
    expect(stale.body.error.code).toBe('stale_version')
    expect((await get('theme')).body.data.value.accent).toBe('#123456')

    const revisions = await sql<{ n: number }>(`select count(*)::int as n from revisions where entity_key = 'theme'`)
    expect(revisions[0]!.n).toBe(1)
  })

  it('keeps no revision of a save that changes nothing', async () => {
    const { body } = await get('theme')
    await sql(`delete from revisions where entity_key = 'theme'`)
    const again = await put('theme', { version: body.data.version, value: body.data.value })
    expect(again.status).toBe(200)
    expect(await sql(`select 1 from revisions where entity_key = 'theme'`)).toEqual([])
  })

  it('refuses a value the schema does not accept, a version that is not one, and an unknown key', async () => {
    const { body } = await get('theme')
    expect((await put('theme', { version: body.data.version, value: { accent: 'red' } })).status).toBe(422)
    expect((await put('theme', { version: 'yesterday', value: body.data.value })).status).toBe(422)
    expect((await put('site', { version: null, value: {} })).status).toBe(404)
  })
})
