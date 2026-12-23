import type { PGlite } from '@electric-sql/pglite'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { adminRequest, migratedDatabase, params, read } from '@/test/routes'

/**
 * A6 through the real routes, on a real Postgres: pages from templates and
 * copies, pages in the trash, a page's search settings, redirects, and what a
 * publish makes of them. Only the session is faked. The seed's content is
 * there too, so every query is scoped to the rows a test made.
 */
const pg = vi.hoisted(() => ({ db: null as PGlite | null }))
const requireUser = vi.hoisted(() => vi.fn())

vi.mock('@/lib/db', async () => (await import('@/test/pglite-db')).dbOver(() => pg.db!))
vi.mock('@/lib/auth', () => ({ requireUser, clientIp: () => '127.0.0.1' }))

const pages = await import('@/app/api/admin/pages/route')
const page = await import('@/app/api/admin/pages/[...slug]/route')
const redirects = await import('@/app/api/admin/redirects/route')
const redirect = await import('@/app/api/admin/redirects/[id]/route')
const { POST: addBlock } = await import('@/app/api/admin/blocks/route')
const { GET: listTrash } = await import('@/app/api/admin/trash/route')
const trashItem = await import('@/app/api/admin/trash/[kind]/[id]/route')
const { assemblePublication, checksumOf } = await import('@/lib/publish')

const sql = async <T = Record<string, unknown>>(text: string, values?: unknown[]) =>
  (await pg.db!.query<T>(text, values)).rows

const slugParams = (slug: string) => params({ slug: slug.split('/') })

const call = {
  create: async (body: Record<string, unknown>) => read(await pages.POST(adminRequest('/api/admin/pages', 'POST', body))),
  patch: async (slug: string, body: Record<string, unknown>) =>
    read(await page.PATCH(adminRequest(`/api/admin/pages/${slug}`, 'PATCH', body), slugParams(slug))),
  trash: async (slug: string) => read(await page.DELETE(adminRequest(`/api/admin/pages/${slug}`, 'DELETE'), slugParams(slug))),
  restore: async (kind: string, id: string) =>
    read(await trashItem.POST(adminRequest(`/api/admin/trash/${kind}/${id}`, 'POST'), params({ kind, id }))),
  purge: async (id: string, unlink = false) =>
    read(
      await trashItem.DELETE(
        adminRequest(`/api/admin/trash/page/${id}${unlink ? '?unlink=1' : ''}`, 'DELETE'),
        params({ kind: 'page', id }),
      ),
    ),
  listTrash: async () => read(await listTrash(adminRequest('/api/admin/trash'))),
  addRedirect: async (body: Record<string, unknown>) =>
    read(await redirects.POST(adminRequest('/api/admin/redirects', 'POST', body))),
  listRedirects: async () => read(await redirects.GET(adminRequest('/api/admin/redirects'))),
  editRedirect: async (id: string, body: Record<string, unknown>) =>
    read(await redirect.PATCH(adminRequest(`/api/admin/redirects/${id}`, 'PATCH', body), params({ id }))),
  removeRedirect: async (id: string) =>
    read(await redirect.DELETE(adminRequest(`/api/admin/redirects/${id}`, 'DELETE'), params({ id }))),
}

async function section(slug: string, type = 'metrics') {
  const added = await read(await addBlock(adminRequest('/api/admin/blocks', 'POST', { pageSlug: slug, type })))
  return added.body.data.id as string
}

const sectionsOf = async (slug: string) =>
  sql<{ id: string; type: string }>(
    `select b.id, b.type from blocks b join pages p on p.id = b.page_id
      where p.slug = $1 and b.deleted_at is null order by b.position`,
    [slug],
  )

const pageRow = async (slug: string) =>
  (
    await sql<{ id: string; status: string; canonical: string; noindex: boolean; in_sitemap: boolean; deleted_at: string | null }>(
      `select id, status, canonical, noindex, in_sitemap, deleted_at from pages where slug = $1`,
      [slug],
    )
  )[0]

const fieldErrors = (body: { error?: { fields?: { path: string; message: string }[] } }) =>
  Object.fromEntries((body.error?.fields ?? []).map((field) => [field.path, field.message]))

beforeAll(async () => {
  pg.db = await migratedDatabase()
  const [owner] = await sql<{ id: string }>(`insert into admin_users (email, password_hash) values ('owner@a6.test', 'x') returning id`)
  requireUser.mockResolvedValue({ user: { id: owner!.id } })
})

beforeEach(async () => {
  await sql(`delete from redirects`)
  await sql(`delete from entries where collection = 'navigation' and slug like 'a6-%'`)
  await sql(`delete from pages where slug like 'a6-%'`)
})

afterAll(async () => {
  await pg.db?.close()
})

describe('a new page', () => {
  it('starts blank and published, as it always has', async () => {
    const created = await call.create({ slug: 'a6-blank' })
    expect(created.status).toBe(201)
    expect(created.body.data.page).toMatchObject({ slug: 'a6-blank', status: 'published', blocks: 0, canonical: '', noindex: false, inSitemap: true })
  })

  it('from a template holds its sections in order, from their defaults, and stays a draft', async () => {
    const created = await call.create({ slug: 'a6-case', template: 'case_study' })
    expect(created.status).toBe(201)
    expect(created.body.data.page).toMatchObject({ status: 'draft', blocks: 3 })
    expect((await sectionsOf('a6-case')).map((row) => row.type)).toEqual(['case_study', 'process', 'cta_banner'])
    const languages = await sql<{ locale: string; status: string }>(
      `select t.locale, t.status from block_translations t join blocks b on b.id = t.block_id
         join pages p on p.id = b.page_id where p.slug = 'a6-case'`,
    )
    expect(new Set(languages.map((row) => `${row.locale}:${row.status}`))).toEqual(new Set(['en:draft']))
  })

  it('refuses a template it does not know', async () => {
    const refused = await call.create({ slug: 'a6-odd', template: 'portfolio' })
    expect(refused.status).toBe(422)
  })
})

describe('duplicating a page', () => {
  it('copies every section in order with each language, its listing and indexing, but not its canonical', async () => {
    await call.create({ slug: 'a6-source' })
    const first = await section('a6-source', 'metrics')
    await section('a6-source', 'cta_banner')
    await sql(`insert into block_translations (block_id, locale, content, status) values ($1, 'ru', '{}', 'stale')`, [first])
    await call.patch('a6-source', { seo: { en: { title: 'Source' } }, noindex: true, canonical: '/work' })

    const copied = await call.create({ slug: 'a6-copy', from: 'a6-source' })
    expect(copied.status).toBe(201)
    expect(copied.body.data.page).toMatchObject({ slug: 'a6-copy', status: 'draft', blocks: 2, noindex: true, canonical: '' })
    expect(copied.body.data.page.seo).toEqual({ en: { title: 'Source' } })
    expect((await sectionsOf('a6-copy')).map((row) => row.type)).toEqual(['metrics', 'cta_banner'])
    const [copyFirst] = await sectionsOf('a6-copy')
    const languagesOf = async (id: string) =>
      sql(`select locale, content, status from block_translations where block_id = $1 order by locale`, [id])
    expect(await languagesOf(copyFirst!.id)).toEqual(await languagesOf(first))
    expect((await sectionsOf('a6-source')).length).toBe(2)
  })

  it('refuses the footer’s page, a page that is not there, and an address a trashed page holds', async () => {
    expect((await call.create({ slug: 'a6-footer', from: 'site' })).status).toBe(409)
    expect((await call.create({ slug: 'a6-nothing', from: 'a6-missing' })).status).toBe(404)
    await call.create({ slug: 'a6-gone' })
    await call.trash('a6-gone')
    const taken = await call.create({ slug: 'a6-gone' })
    expect(taken.status).toBe(409)
    expect(taken.body.error.message).toMatch(/Trash/)
  })
})

describe('a page in the trash', () => {
  it('is listed with its sections, comes back whole, and keeps its sections from being restored alone', async () => {
    await call.create({ slug: 'a6-away' })
    const held = await section('a6-away')
    await call.trash('a6-away')
    const { id } = (await pageRow('a6-away'))!

    const listed = await call.listTrash()
    const item = listed.body.data.items.find((entry: { kind: string; id: string }) => entry.kind === 'page' && entry.id === id)
    expect(item).toMatchObject({ title: '/a6-away', parent: 'a6-away', sections: 1, restorable: true })

    await sql(`update blocks set deleted_at = now() where id = $1`, [held])
    const alone = await call.restore('section', held)
    expect(alone.status).toBe(409)
    expect(alone.body.error.message).toMatch(/Restore the page first/)
    await sql(`update blocks set deleted_at = null where id = $1`, [held])

    const back = await call.restore('page', id)
    expect(back.status).toBe(200)
    expect((await pageRow('a6-away'))?.deleted_at).toBeNull()
    expect(await sectionsOf('a6-away')).toHaveLength(1)
  })

  it('is deleted for good only past the guards: no sections, and menu items only when told to unlink', async () => {
    await call.create({ slug: 'a6-held' })
    const held = await section('a6-held')
    await call.trash('a6-held')
    const heldId = (await pageRow('a6-held'))!.id
    const refused = await call.purge(heldId)
    expect(refused.status).toBe(409)
    expect(refused.body.error.message).toMatch(/1 section/)
    expect(held).toBeTruthy()

    await call.create({ slug: 'a6-linked' })
    await sql(`insert into entries (collection, slug, position, data) values ('navigation', 'a6-linked-item', 9100, $1)`, [
      JSON.stringify({ page: 'a6-linked', external: '', placement: 'both' }),
    ])
    await call.trash('a6-linked')
    const linkedId = (await pageRow('a6-linked'))!.id
    expect((await call.purge(linkedId)).status).toBe(409)
    const purged = await call.purge(linkedId, true)
    expect(purged.status).toBe(200)
    expect(purged.body.data).toMatchObject({ deleted: true, unlinked: 1 })
    expect(await pageRow('a6-linked')).toBeUndefined()
    expect(await sql(`select 1 from entries where slug = 'a6-linked-item' and deleted_at is null`)).toHaveLength(0)
  })

  it('takes no new sections', async () => {
    await call.create({ slug: 'a6-closed' })
    await call.trash('a6-closed')
    const added = await addBlock(adminRequest('/api/admin/blocks', 'POST', { pageSlug: 'a6-closed', type: 'metrics' }))
    expect(added.status).toBe(404)
  })
})

describe('the pages the site can’t do without', () => {
  beforeEach(() => sql(`insert into pages (slug, status) values ('home', 'published'), ('site', 'published') on conflict do nothing`))

  it('keeps the front page and the footer’s page published and at their address', async () => {
    for (const slug of ['home', 'site']) {
      for (const change of [{ status: 'draft' }, { status: 'archived' }, { slug: 'a6-renamed' }]) {
        const refused = await call.patch(slug, change)
        expect(refused.status, `${slug} ${JSON.stringify(change)}`).toBe(422)
        expect(refused.body.error.code).toBe('root_page')
      }
      expect((await pageRow(slug))?.status).toBe('published')
    }
  })

  it('still takes their other settings, and publishes one that was left a draft', async () => {
    await sql(`update pages set status = 'draft' where slug = 'home'`)
    expect((await call.patch('home', { status: 'published', slug: 'home' })).status).toBe(200)
    expect((await pageRow('home'))?.status).toBe('published')
    expect((await call.patch('site', { inSitemap: true })).status).toBe(200)
  })
})

describe('a page’s search settings', () => {
  beforeEach(async () => {
    await call.create({ slug: 'a6-target' })
    await section('a6-target')
    await call.create({ slug: 'a6-seo' })
  })

  it('saves a canonical address, noindex and the sitemap choice, and reads its own address as none', async () => {
    const saved = await call.patch('a6-seo', { canonical: '/a6-target', noindex: true, inSitemap: false })
    expect(saved.status).toBe(200)
    expect(await pageRow('a6-seo')).toMatchObject({ canonical: '/a6-target', noindex: true, in_sitemap: false })

    expect((await call.patch('a6-seo', { canonical: 'https://norav.dev/a6-seo' })).status).toBe(200)
    expect((await pageRow('a6-seo'))?.canonical).toBe('')
    expect((await call.patch('a6-seo', { canonical: 'https://example.com/elsewhere' })).status).toBe(200)
    expect((await pageRow('a6-seo'))?.canonical).toBe('https://example.com/elsewhere')
  })

  it('refuses a canonical that leads nowhere, or out of the app', async () => {
    for (const canonical of ['/a6-missing', '/lab', 'http://example.com', '/ru/a6-target']) {
      const refused = await call.patch('a6-seo', { canonical })
      expect(refused.status, canonical).toBe(422)
      expect(fieldErrors(refused.body).canonical, canonical).toBeTruthy()
    }
  })

  it('sends the old address on when a published page moves, and moves what pointed at it', async () => {
    await call.create({ slug: 'a6-moving' })
    await section('a6-moving')
    await call.addRedirect({ from: '/a6-older', to: '/a6-moving' })
    await call.patch('a6-seo', { canonical: '/a6-moving' })

    const moved = await call.patch('a6-moving', { slug: 'a6-moved', redirectOld: true })
    expect(moved.status).toBe(200)
    const rows = await sql<{ from_path: string; to_path: string; permanent: boolean }>(
      `select from_path, to_path, permanent from redirects order by from_path`,
    )
    expect(rows).toEqual([
      { from_path: '/a6-moving', to_path: '/a6-moved', permanent: true },
      { from_path: '/a6-older', to_path: '/a6-moved', permanent: true },
    ])
    expect((await pageRow('a6-seo'))?.canonical).toBe('/a6-moved')
  })

  it('leaves no loop when a page moves back, and drops a redirect from the address it moves onto', async () => {
    await call.create({ slug: 'a6-there' })
    await section('a6-there')
    await call.patch('a6-there', { slug: 'a6-elsewhere', redirectOld: true })
    await call.patch('a6-elsewhere', { slug: 'a6-there', redirectOld: true })
    const rows = await sql<{ from_path: string; to_path: string }>(`select from_path, to_path from redirects order by from_path`)
    expect(rows).toEqual([{ from_path: '/a6-elsewhere', to_path: '/a6-there' }])
  })

  it('keeps a redirect an editor made from the old address', async () => {
    await call.create({ slug: 'a6-kept' })
    await section('a6-kept')
    await sql(`insert into redirects (from_path, to_path, permanent, note) values ('/a6-kept', '/a6-target', false, 'mine')`)
    await call.patch('a6-kept', { slug: 'a6-kept-moved', redirectOld: true })
    const rows = await sql(`select from_path, to_path, permanent, note from redirects where from_path = '/a6-kept'`)
    expect(rows).toEqual([{ from_path: '/a6-kept', to_path: '/a6-target', permanent: false, note: 'mine' }])
  })

  it('moves without a redirect when not asked for one', async () => {
    await call.create({ slug: 'a6-quiet' })
    await call.patch('a6-quiet', { slug: 'a6-quieter' })
    expect(await sql(`select 1 from redirects`)).toHaveLength(0)
  })
})

describe('redirects', () => {
  beforeEach(async () => {
    await call.create({ slug: 'a6-target' })
    await section('a6-target')
    await call.create({ slug: 'a6-empty' })
  })

  it('adds, lists, edits and deletes a redirect, tidying what was typed', async () => {
    const added = await call.addRedirect({ from: '/a6-old/', to: 'https://norav.dev/a6-target', note: ' moved ' })
    expect(added.status).toBe(201)
    expect(added.body.data.redirect).toMatchObject({ from: '/a6-old', to: '/a6-target', permanent: true, note: 'moved', problem: null })
    const id = added.body.data.redirect.id as string

    const listed = await call.listRedirects()
    expect(listed.body.data.redirects).toHaveLength(1)
    expect(listed.body.data.fixed.map((row: { from: string }) => row.from)).toContain('/cv')

    const edited = await call.editRedirect(id, { from: '/a6-old', to: '/a6-target', permanent: false })
    expect(edited.status).toBe(200)
    expect(edited.body.data.redirect.permanent).toBe(false)

    expect((await call.removeRedirect(id)).status).toBe(200)
    expect(await sql(`select 1 from redirects`)).toHaveLength(0)
  })

  it('refuses one that shadows a page, leads nowhere, chains, loops or repeats vercel.json', async () => {
    const cases: [Record<string, unknown>, 'from' | 'to'][] = [
      [{ from: '/a6-target', to: '/' }, 'from'],
      [{ from: '/a6-old', to: '/a6-missing' }, 'to'],
      [{ from: '/a6-old', to: '/a6-empty' }, 'to'],
      [{ from: '/a6-old', to: '/a6-old' }, 'to'],
      [{ from: '/cv', to: '/a6-target' }, 'from'],
      [{ from: '/ru/a6-old', to: '/a6-target' }, 'from'],
      [{ from: '/lab/x', to: '/a6-target' }, 'from'],
      [{ from: '/a6-old', to: 'javascript:alert(1)' }, 'to'],
    ]
    for (const [body, field] of cases) {
      const refused = await call.addRedirect(body)
      expect(refused.status, JSON.stringify(body)).toBe(422)
      expect(fieldErrors(refused.body)[field], JSON.stringify(body)).toBeTruthy()
    }

    await call.addRedirect({ from: '/a6-first', to: '/a6-target' })
    const chained = await call.addRedirect({ from: '/a6-second', to: '/a6-first' })
    expect(fieldErrors(chained.body).to).toMatch(/redirects too/)
    const again = await call.addRedirect({ from: '/a6-first', to: '/' })
    expect([409, 422]).toContain(again.status)
  })

  it('takes along the redirects that led to the address a new one starts at, so none becomes a chain', async () => {
    await call.create({ slug: 'a6-middle' })
    await section('a6-middle')
    await call.addRedirect({ from: '/a6-first', to: '/a6-middle' })
    await call.trash('a6-middle')
    const added = await call.addRedirect({ from: '/a6-middle', to: '/a6-target' })
    expect(added.status).toBe(201)
    expect(added.body.data.followed).toBe(1)
    const rows = await sql<{ from_path: string; to_path: string }>(`select from_path, to_path from redirects order by from_path`)
    expect(rows).toEqual([
      { from_path: '/a6-first', to_path: '/a6-target' },
      { from_path: '/a6-middle', to_path: '/a6-target' },
    ])
  })

  it('lists one whose page went away with why, and leaves it out of the publish', async () => {
    await call.addRedirect({ from: '/a6-old', to: '/a6-target' })
    await call.trash('a6-target')
    const listed = await call.listRedirects()
    expect(listed.body.data.redirects[0].problem).toMatch(/Nothing on the site answers/)
    const built = await assemblePublication()
    expect(built.payload.locales.en.redirects ?? []).not.toContainEqual(expect.objectContaining({ from: '/a6-old' }))
  })
})

describe('what a publish makes of it', () => {
  beforeEach(async () => {
    await call.create({ slug: 'a6-target' })
    await section('a6-target')
  })

  it('writes redirects in each language, and a page’s search settings only where set', async () => {
    await call.addRedirect({ from: '/a6-old', to: '/a6-target', permanent: false })
    await call.addRedirect({ from: '/a6-out', to: 'https://example.com/a', permanent: true })
    await call.create({ slug: 'a6-quiet' })
    await section('a6-quiet')
    await call.patch('a6-quiet', { canonical: '/a6-target', noindex: true, inSitemap: false })

    const { payload } = await assemblePublication()
    expect(payload.locales.en.redirects).toEqual(
      expect.arrayContaining([
        { from: '/a6-old', to: '/a6-target', permanent: false },
        { from: '/a6-out', to: 'https://example.com/a', permanent: true },
      ]),
    )
    expect(payload.locales.ru.redirects).toEqual(
      expect.arrayContaining([
        { from: '/ru/a6-old', to: '/ru/a6-target', permanent: false },
        { from: '/ru/a6-out', to: 'https://example.com/a', permanent: true },
      ]),
    )
    const quiet = (locale: 'en' | 'ru') => payload.locales[locale].pages.find((row) => row.slug === 'a6-quiet')
    expect(quiet('en')).toMatchObject({ canonical: '/a6-target', noindex: true, sitemap: false })
    expect(quiet('ru')).toMatchObject({ canonical: '/ru/a6-target' })
    const target = payload.locales.en.pages.find((row) => row.slug === 'a6-target')
    expect(target).not.toHaveProperty('canonical')
    expect(target).not.toHaveProperty('noindex')
    expect(target).not.toHaveProperty('sitemap')
  })

  it('leaves out a page in the trash, and its sections', async () => {
    await call.trash('a6-target')
    const { payload } = await assemblePublication()
    expect(payload.locales.en.pages.map((row) => row.slug)).not.toContain('a6-target')
  })

  it('hashes content without redirects as it always has', async () => {
    const { payload } = await assemblePublication()
    expect(payload.locales.en).not.toHaveProperty('redirects')
    const withEmpty = { locales: { en: { ...payload.locales.en, redirects: [] }, ru: { ...payload.locales.ru, redirects: [] } } }
    expect(checksumOf(withEmpty)).toBe(checksumOf(payload))
  })
})
