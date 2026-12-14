import type { PGlite } from '@electric-sql/pglite'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { adminRequest, migratedDatabase, params, read } from '@/test/routes'

/**
 * Copying, the trash and search through the real routes, on a real Postgres.
 * Only the session is faked. The seed's content is there too, so every query
 * here is scoped to the rows the test made.
 */
const pg = vi.hoisted(() => ({ db: null as PGlite | null }))
const requireUser = vi.hoisted(() => vi.fn())

vi.mock('@/lib/db', async () => (await import('@/test/pglite-db')).dbOver(() => pg.db!))
vi.mock('@/lib/auth', () => ({ requireUser, clientIp: () => '127.0.0.1' }))

const { POST: createBlock } = await import('@/app/api/admin/blocks/route')
const { PATCH: patchBlock, DELETE: removeBlock } = await import('@/app/api/admin/blocks/[id]/route')
const { POST: duplicateBlock } = await import('@/app/api/admin/blocks/[id]/duplicate/route')
const { DELETE: removeEntry } = await import('@/app/api/admin/entries/[id]/route')
const { POST: duplicateEntry } = await import('@/app/api/admin/entries/[id]/duplicate/route')
const { DELETE: removePost } = await import('@/app/api/admin/posts/[id]/route')
const { GET: listTrash } = await import('@/app/api/admin/trash/route')
const { POST: restore, DELETE: purge } = await import('@/app/api/admin/trash/[kind]/[id]/route')
const { GET: search } = await import('@/app/api/admin/search/route')

const sql = async <T = Record<string, unknown>>(text: string, values?: unknown[]) =>
  (await pg.db!.query<T>(text, values)).rows

const PAGE = 'a3-edit'
const OTHER = 'a3-other'
const NOT_AN_ID = '00000000-0000-4000-8000-000000000000'

async function addSection(type = 'projects_intro', slug = PAGE, title = 'Selected work') {
  const created = await read(await createBlock(adminRequest('/api/admin/blocks', 'POST', { pageSlug: slug, type })))
  const id = created.body.data.id as string
  const version = (await sql<{ version: number }>(`select version from blocks where id = $1`, [id]))[0]!.version
  await read(
    await patchBlock(
      adminRequest(`/api/admin/blocks/${id}`, 'PATCH', {
        version,
        translations: [
          { locale: 'en', content: { title, body: 'Things built for teams.', imageAlt: '', linkLabel: 'All work' } },
          { locale: 'ru', content: { title: 'Избранное' }, stale: true },
        ],
      }),
      params({ id }),
    ),
  )
  return id
}

const order = async (slug = PAGE) =>
  (
    await sql<{ id: string }>(
      `select b.id from blocks b join pages p on p.id = b.page_id where p.slug = $1 and b.deleted_at is null order by b.position`,
      [slug],
    )
  ).map((row) => row.id)

const translations = async (id: string) =>
  sql<{ locale: string; content: Record<string, unknown>; status: string }>(
    `select locale, content, status from block_translations where block_id = $1 order by locale`,
    [id],
  )

async function addEntry(slug: string, label: string, position: number) {
  const [row] = await sql<{ id: string }>(
    `insert into entries (collection, slug, position, data) values ('navigation', $1, $2, '{"page":"/","external":""}') returning id`,
    [slug, position],
  )
  await sql(
    `insert into entry_translations (entry_id, locale, data, status) values ($1, 'en', $2, 'ready'), ($1, 'ru', $3, 'ready')`,
    [row!.id, JSON.stringify({ label }), JSON.stringify({ label: `${label} RU` })],
  )
  return row!.id
}

const navigation = async () =>
  sql<{ id: string; slug: string }>(
    `select id, slug from entries where collection = 'navigation' and slug like 'a3-%' and deleted_at is null order by position`,
  )

const call = {
  duplicateBlock: async (id: string, body: Record<string, unknown> = {}) =>
    read(await duplicateBlock(adminRequest(`/api/admin/blocks/${id}/duplicate`, 'POST', body), params({ id }))),
  duplicateEntry: async (id: string) =>
    read(await duplicateEntry(adminRequest(`/api/admin/entries/${id}/duplicate`, 'POST'), params({ id }))),
  removeBlock: async (id: string) => read(await removeBlock(adminRequest(`/api/admin/blocks/${id}`, 'DELETE'), params({ id }))),
  removeEntry: async (id: string) => read(await removeEntry(adminRequest(`/api/admin/entries/${id}`, 'DELETE'), params({ id }))),
  removePost: async (id: string) => read(await removePost(adminRequest(`/api/admin/posts/${id}`, 'DELETE'), params({ id }))),
  restore: async (kind: string, id: string) =>
    read(await restore(adminRequest(`/api/admin/trash/${kind}/${id}`, 'POST'), params({ kind, id }))),
  purge: async (kind: string, id: string) =>
    read(await purge(adminRequest(`/api/admin/trash/${kind}/${id}`, 'DELETE'), params({ kind, id }))),
  trash: async () => read(await listTrash(adminRequest('/api/admin/trash'))),
  search: async (q: string) => read(await search(adminRequest(`/api/admin/search?q=${encodeURIComponent(q)}`))),
}

beforeAll(async () => {
  pg.db = await migratedDatabase()
  const [owner] = await sql<{ id: string }>(`insert into admin_users (email, password_hash) values ('owner@a3.test', 'x') returning id`)
  requireUser.mockResolvedValue({ user: { id: owner!.id } })
})

beforeEach(async () => {
  await sql(`delete from pages where slug in ($1, $2)`, [PAGE, OTHER])
  await sql(`insert into pages (slug, status) values ($1, 'published'), ($2, 'published')`, [PAGE, OTHER])
  await sql(`delete from entries where collection = 'navigation' and slug like 'a3-%'`)
  await sql(`delete from posts where slug like 'a3-%'`)
  await sql(`delete from media where storage_key like 'a3/%'`)
})

afterAll(async () => {
  await pg.db?.close()
})

describe('duplicating a section', () => {
  it('puts the copy right below the original, every language with it, each keeping its status, and no anchor', async () => {
    const first = await addSection()
    const second = await addSection()
    await sql(`update blocks set anchor_id = 'work' where id = $1`, [first])

    const copied = await call.duplicateBlock(first)
    expect(copied.status).toBe(201)
    const copy = copied.body.data.id as string
    expect(await order()).toEqual([first, copy, second])
    expect(await translations(copy)).toEqual(await translations(first))
    expect((await translations(copy)).map((row) => row.status)).toEqual(['ready', 'stale'])
    expect((await sql<{ anchor_id: string | null }>(`select anchor_id from blocks where id = $1`, [copy]))[0]?.anchor_id).toBeNull()
  })

  it('copies to the end of another page', async () => {
    const source = await addSection()
    const there = await addSection('projects_intro', OTHER, 'Already there')
    const copied = await call.duplicateBlock(source, { pageSlug: OTHER })
    expect(copied.body.data.pageSlug).toBe(OTHER)
    expect(await order(OTHER)).toEqual([there, copied.body.data.id])
    expect(await order()).toEqual([source])
  })

  it('refuses a second copy of a section a page may hold once, and answers 404 for what is not there', async () => {
    const footer = await addSection('site_footer')
    expect((await call.duplicateBlock(footer)).status).toBe(409)
    expect((await call.duplicateBlock(NOT_AN_ID)).status).toBe(404)
    expect((await call.duplicateBlock('not-an-id')).status).toBe(404)
    expect((await call.duplicateBlock(footer, { pageSlug: 'a3-nowhere' })).status).toBe(404)
  })
})

describe('duplicating a row', () => {
  it('puts the copy right below the original under a free address, with its text in every language', async () => {
    const home = await addEntry('a3-home', 'Home', 1)
    const work = await addEntry('a3-work', 'Work', 2)

    const first = await call.duplicateEntry(home)
    expect(first.status).toBe(201)
    expect(first.body.data.slug).toBe('a3-home-copy')
    const again = await call.duplicateEntry(home)
    expect(again.body.data.slug).toBe('a3-home-copy-2')

    expect((await navigation()).map((row) => row.slug)).toEqual(['a3-home', 'a3-home-copy-2', 'a3-home-copy', 'a3-work'])
    expect((await navigation()).at(-1)?.id).toBe(work)
    const text = await sql<{ locale: string; data: { label: string } }>(
      `select locale, data from entry_translations where entry_id = $1 order by locale`,
      [first.body.data.id],
    )
    expect(text.map((row) => row.data.label)).toEqual(['Home', 'Home RU'])
  })
})

describe('the trash', () => {
  it('lists a removed section with where it was, and restores it between the neighbours it had', async () => {
    const [a, b, c] = [await addSection(), await addSection('projects_intro', PAGE, 'Middle'), await addSection()]
    await call.removeBlock(b)
    expect(await order()).toEqual([a, c])

    const listed = (await call.trash()).body.data.items.find((item: { id: string }) => item.id === b)
    expect(listed).toMatchObject({ kind: 'section', title: 'Middle', type: 'Work intro', place: `/${PAGE}`, parent: PAGE })
    expect(Number.isNaN(Date.parse(listed.deletedAt))).toBe(false)

    const restored = await call.restore('section', b)
    expect(restored.status).toBe(200)
    expect(restored.body.data).toMatchObject({ id: b, parent: PAGE, note: null })
    expect(await order()).toEqual([a, b, c])
    expect((await call.trash()).body.data.items.some((item: { id: string }) => item.id === b)).toBe(false)
    expect((await call.restore('section', b)).status).toBe(404)
  })

  it('gives up an anchor another section took meanwhile, and says so', async () => {
    const gone = await addSection()
    await sql(`update blocks set anchor_id = 'work' where id = $1`, [gone])
    await call.removeBlock(gone)
    const taker = await addSection()
    await sql(`update blocks set anchor_id = 'work' where id = $1`, [taker])

    const restored = await call.restore('section', gone)
    expect(restored.status).toBe(200)
    expect(restored.body.data.note).toMatch(/anchor/i)
    expect((await sql<{ anchor_id: string | null }>(`select anchor_id from blocks where id = $1`, [gone]))[0]?.anchor_id).toBeNull()
  })

  it('numbers a row’s address another row took meanwhile', async () => {
    const gone = await addEntry('a3-about', 'About', 1)
    await call.removeEntry(gone)
    await addEntry('a3-about', 'About again', 2)

    const restored = await call.restore('row', gone)
    expect(restored.status).toBe(200)
    expect(restored.body.data.note).toMatch(/a3-about-2/)
    expect((await navigation()).map((row) => row.slug)).toEqual(['a3-about-2', 'a3-about'])
  })

  it('restores a removed post', async () => {
    const [post] = await sql<{ id: string }>(`insert into posts (slug) values ('a3-note') returning id`)
    await sql(`insert into post_translations (post_id, locale, title) values ($1, 'en', 'A note')`, [post!.id])
    expect((await call.removePost(post!.id)).status).toBe(200)
    expect((await call.trash()).body.data.items.find((item: { id: string }) => item.id === post!.id)).toMatchObject({
      kind: 'post',
      title: 'A note',
    })
    expect((await call.restore('post', post!.id)).status).toBe(200)
    expect((await sql(`select 1 from posts where id = $1 and deleted_at is null`, [post!.id])).length).toBe(1)
  })

  it('keeps a section whose kind the CMS no longer has in the trash: deletable, not restorable', async () => {
    const [page] = await sql<{ id: string }>(`select id from pages where slug = $1`, [PAGE])
    const [old] = await sql<{ id: string }>(
      `insert into blocks (page_id, type, position, deleted_at) values ($1, 'kit_tool_stack', 99, now()) returning id`,
      [page!.id],
    )
    const listed = (await call.trash()).body.data.items.find((item: { id: string }) => item.id === old!.id)
    expect(listed).toMatchObject({ kind: 'section', type: 'kit_tool_stack', restorable: false })

    const refused = await call.restore('section', old!.id)
    expect(refused.status).toBe(409)
    expect(refused.body.error.message).toMatch(/no longer a kind/)
    expect((await sql(`select 1 from blocks where id = $1 and deleted_at is not null`, [old!.id])).length).toBe(1)
    expect((await call.purge('section', old!.id)).status).toBe(200)
  })

  it('deletes for good only what is in the trash, its text with it', async () => {
    const live = await addSection()
    expect((await call.purge('section', live)).status).toBe(404)
    expect(await order()).toEqual([live])

    await call.removeBlock(live)
    const purged = await call.purge('section', live)
    expect(purged.status).toBe(200)
    expect(await sql(`select 1 from blocks where id = $1`, [live])).toEqual([])
    expect(await translations(live)).toEqual([])
    expect((await call.restore('section', live)).status).toBe(404)
    const [logged] = await sql<{ diff: { was: { type: string } } }>(
      `select diff from audit_log where action = 'block.purge' and entity_id = $1`,
      [live],
    )
    expect(logged?.diff.was.type).toBe('projects_intro')
  })

  it('answers 404 for a kind or an id it does not know', async () => {
    expect((await call.restore('page', NOT_AN_ID)).status).toBe(404)
    expect((await call.purge('section', 'not-an-id')).status).toBe(404)
    expect((await call.restore('row', NOT_AN_ID)).status).toBe(404)
  })
})

describe('content search', () => {
  it('finds a section by its text in either language, and links to the field and the language', async () => {
    const id = await addSection('projects_intro', PAGE, 'Quietly remarkable')
    const english = (await call.search('remarkable')).body.data.hits.find((hit: { id: string }) => hit.id === id)
    expect(english).toMatchObject({ kind: 'section', parent: PAGE, field: 'title', locale: 'en', fieldLabel: 'Title' })

    const russian = (await call.search('избранн')).body.data.hits.find((hit: { id: string }) => hit.id === id)
    expect(russian).toMatchObject({ field: 'title', locale: 'ru' })
  })

  it('ranks a match in a title above one in a paragraph', async () => {
    const inBody = await addSection('projects_intro', PAGE, 'Plain heading')
    const inTitle = await addSection('projects_intro', PAGE, 'Teams first')
    const hits = (await call.search('teams')).body.data.hits as { id: string; score: number }[]
    const ids = hits.map((hit) => hit.id).filter((hit) => hit === inBody || hit === inTitle)
    expect(ids).toEqual([inTitle, inBody])
  })

  it('finds rows, posts and files by name and alt text, and nothing that was removed', async () => {
    await addEntry('a3-contact', 'Get in touch', 1)
    const [post] = await sql<{ id: string }>(`insert into posts (slug) values ('a3-post') returning id`)
    await sql(`insert into post_translations (post_id, locale, title, body_html) values ($1, 'en', 'Notes', '<p>On getting <b>in touch</b></p>')`, [
      post!.id,
    ])
    await sql(
      `insert into media (storage_key, url, mime, name, alt) values ('a3/one.png', 'https://x.test/one.png', 'image/png', 'touch-screen.png', '{"en":"A hand in touch with glass"}')`,
    )
    const gone = await addSection('projects_intro', PAGE, 'In touch, removed')
    await call.removeBlock(gone)

    const hits = (await call.search('touch')).body.data.hits as { kind: string; id: string; field?: string }[]
    expect(hits.find((hit) => hit.kind === 'row')).toMatchObject({ field: 'label' })
    expect(hits.find((hit) => hit.id === post!.id)).toMatchObject({ kind: 'post', field: 'body' })
    expect(hits.find((hit) => hit.kind === 'media')).toMatchObject({ field: 'name' })
    expect(hits.some((hit) => hit.id === gone)).toBe(false)
  })

  it('answers nothing to a query under two characters', async () => {
    await addSection('projects_intro', PAGE, 'X marks')
    expect((await call.search('x')).body.data.hits).toEqual([])
  })
})
