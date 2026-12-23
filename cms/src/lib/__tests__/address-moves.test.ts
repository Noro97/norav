import type { PGlite } from '@electric-sql/pglite'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { listBlockDefinitions, workIndexBlock, type FormField } from '@norav/content-schema'
import { migratedPglite } from '@/test/pglite-db'
import { adminRequest, params, read } from '@/test/routes'

/** What follows a page or a post to its new address, through the routes that move them. */
const pg = vi.hoisted(() => ({ db: null as PGlite | null }))
const requireUser = vi.hoisted(() => vi.fn())

vi.mock('@/lib/db', async () => (await import('@/test/pglite-db')).dbOver(() => pg.db!))
vi.mock('@/lib/auth', () => ({ requireUser, clientIp: () => '127.0.0.1' }))

const post = await import('@/app/api/admin/posts/[id]/route')
const page = await import('@/app/api/admin/pages/[...slug]/route')
const { PAGE_LISTS, withMovedPages } = await import('../address-moves')
const { publishPages } = await import('../publish-pages')
const { publishDrafts } = await import('../publish-run')

const sql = async <T = Record<string, unknown>>(text: string, values?: unknown[]) =>
  (await pg.db!.query<T>(text, values)).rows

beforeAll(async () => {
  pg.db = await migratedPglite()
  const [owner] = await sql<{ id: string }>(
    `insert into admin_users (email, password_hash) values ('owner@test', 'x') returning id`,
  )
  requireUser.mockResolvedValue({ user: { id: owner!.id } })
})

afterAll(async () => {
  await pg.db?.close()
})

describe('the lists that name pages', () => {
  it('are every one the forms have', () => {
    const named = (fields: readonly FormField[], path: string): string[] =>
      fields.flatMap((field) => [
        ...(field.control === 'page' ? [path] : []),
        ...named(field.fields ?? [], field.field),
      ])
    const lists = listBlockDefinitions().flatMap((block) => named(block.form, '').map((list) => [block.type, list]))
    expect(Object.fromEntries(lists)).toEqual(PAGE_LISTS)
  })

  it('keep a row’s other fields, and leave other kinds of section alone', () => {
    const moved = new Map([['work/old', 'work/new']])
    const items = [{ page: 'work/old', image: '/a.png' }, { page: 'work/other' }]
    expect(withMovedPages('work_index', { title: 'Work', items }, moved)).toEqual({
      title: 'Work',
      items: [{ page: 'work/new', image: '/a.png' }, { page: 'work/other' }],
    })
    expect(withMovedPages('hero', { items }, moved)).toEqual({ items })
  })
})

describe('a renamed page', () => {
  it('keeps its card in every work list, in both languages, and a stale editor can’t write the old address back', async () => {
    const [work] = await sql<{ id: string }>(`insert into pages (slug, status) values ('a7-list', 'published') returning id`)
    await sql(`insert into pages (slug, status) values ('a7-study', 'published')`)
    const [list] = await sql<{ id: string; version: number }>(
      `insert into blocks (page_id, type, position) values ($1, 'work_index', 1000) returning id, version`,
      [work!.id],
    )
    const content = { ...workIndexBlock.defaults.content, items: [{ page: 'a7-study' }, { page: 'about' }] }
    await sql(
      `insert into block_translations (block_id, locale, content, status) values ($1, 'en', $2, 'ready'), ($1, 'ru', $3, 'ready')`,
      [list!.id, JSON.stringify(content), JSON.stringify({ items: [{ page: 'a7-study' }, {}] })],
    )

    const moved = await read(await page.PATCH(adminRequest('/api/admin/pages/a7-study', 'PATCH', { slug: 'a7-moved' }), params({ slug: ['a7-study'] })))
    expect(moved.status).toBe(200)

    const rows = await sql<{ locale: string; items: unknown }>(
      `select locale, content -> 'items' as items from block_translations where block_id = $1 order by locale`,
      [list!.id],
    )
    expect(rows).toEqual([
      { locale: 'en', items: [{ page: 'a7-moved' }, { page: 'about' }] },
      { locale: 'ru', items: [{ page: 'a7-moved' }, {}] },
    ])
    const [now] = await sql<{ version: number }>(`select version from blocks where id = $1`, [list!.id])
    expect(now!.version).toBe(list!.version + 1)
  })
})

describe('a post’s new address', () => {
  let id: string
  let version: number

  const redirects = () =>
    sql<{ from_path: string; to_path: string }>(`select from_path, to_path from redirects order by from_path`)
  async function move(slug: string) {
    const { status, body } = await read(await post.PATCH(adminRequest(`/api/admin/posts/${id}`, 'PATCH', { version, slug }), params({ id })))
    expect(status, JSON.stringify(body)).toBe(200)
    version = body.data.post.version
  }
  async function publish() {
    const published = await publishDrafts({ actorId: null })
    if (!published.ok) throw new Error(JSON.stringify(published))
  }

  beforeEach(async () => {
    await sql(`delete from redirects`)
    await sql(`delete from posts`)
    const [row] = await sql<{ id: string; version: number }>(
      `insert into posts (slug, status, published_at) values ('first', 'published', now() - interval '1 day') returning id, version`,
    )
    id = row!.id
    version = row!.version
    await sql(`insert into post_translations (post_id, locale, title, body_html) values ($1, 'en', 'A post', '<p>Text.</p>')`, [id])
  })

  it('sends on the address readers have, however many were tried before the next publish', async () => {
    await publish()
    await move('second')
    await move('third')
    expect(await redirects()).toEqual([{ from_path: '/writing/first', to_path: '/writing/third' }])
  })

  it('leaves nothing behind when it goes back, or was never out', async () => {
    await publish()
    await move('second')
    await move('first')
    expect(await redirects()).toEqual([])

    await sql(`update posts set status = 'draft' where id = $1`, [id])
    await publish()
    await move('second')
    expect(await redirects()).toEqual([])
  })

  it('takes along the redirects and canonicals that led to it', async () => {
    await publish()
    await sql(`insert into redirects (from_path, to_path) values ('/old-notes', '/writing/first')`)
    await sql(`update pages set canonical = '/writing/first' where slug = 'about'`)
    await move('second')
    expect(await redirects()).toEqual([
      { from_path: '/old-notes', to_path: '/writing/second' },
      { from_path: '/writing/first', to_path: '/writing/second' },
    ])
    expect(await sql(`select canonical from pages where slug = 'about'`)).toEqual([{ canonical: '/writing/second' }])
    await sql(`update pages set canonical = '' where slug = 'about'`)
  })

  it('keeps a live redirect to it working while only a page is published', async () => {
    await sql(`insert into redirects (from_path, to_path) values ('/talk', '/writing/first')`)
    await publish()
    await move('second')
    await sql(`update pages set seo = jsonb_build_object('title', 'About, on its own') where slug = 'about'`)
    const liveRedirects = async () => {
      const [row] = await sql<{ redirects: unknown }>(
        `select payload #> '{locales,ru,redirects}' as redirects from publications order by publications.version desc limit 1`,
      )
      return row!.redirects
    }
    const only = await publishPages({ selection: { pages: ['about'] }, actorId: null })
    expect(only).toMatchObject({ ok: true, unchanged: false })
    expect(await liveRedirects()).toEqual([{ from: '/ru/talk', to: '/ru/writing/first', permanent: true }])

    await publishPages({ selection: { pages: [], posts: [id] }, actorId: null })
    expect(await liveRedirects()).toEqual([
      { from: '/ru/talk', to: '/ru/writing/second', permanent: true },
      { from: '/ru/writing/first', to: '/ru/writing/second', permanent: true },
    ])
  })

  it('leaves another redirect alone while the post is a draft', async () => {
    await sql(`update posts set status = 'draft' where id = $1`, [id])
    await sql(`insert into redirects (from_path, to_path) values ('/writing/second', '/work')`)
    await move('second')
    expect(await redirects()).toEqual([{ from_path: '/writing/second', to_path: '/work' }])
  })
})
