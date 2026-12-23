import type { PGlite } from '@electric-sql/pglite'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { workIndexBlock } from '@norav/content-schema'
import { migratedPglite } from '@/test/pglite-db'

/**
 * Publishing one page on top of the live site, on every migration's content:
 * only that page's drafts go live, checked exactly as a full publish is.
 */
const pg = vi.hoisted(() => ({ db: null as PGlite | null }))

vi.mock('@/lib/db', async () => (await import('@/test/pglite-db')).dbOver(() => pg.db!))

const { publishDrafts } = await import('../publish-run')
const { liveDocument, planPages, publishPages } = await import('../publish-pages')
const { planPublish } = await import('../publish-plan')
const { restorePublication } = await import('../publish-restore')

const sql = async <T = Record<string, unknown>>(text: string, params?: unknown[]) =>
  (await pg.db!.query<T>(text, params)).rows

let owner: string
let banner: string
let bannerText: Record<string, unknown>
let contactSeo: unknown

const livePayload = async () =>
  (await sql<{ payload: { locales: { en: { pages: { slug: string; seo: { title?: string }; blocks: { id: string; content: Record<string, unknown> }[] }[] } } } }>(
    `select payload from publications order by version desc limit 1`,
  ))[0]!.payload.locales.en
const livePage = async (slug: string) => (await livePayload()).pages.find((page) => page.slug === slug)
const setBanner = (content: Record<string, unknown>) =>
  sql(`update block_translations set content = $2 where block_id = $1 and locale = 'en'`, [banner, JSON.stringify(content)])
const retitleContact = (title: string) =>
  sql(`update pages set seo = seo || jsonb_build_object('en', coalesce(seo->'en', '{}'::jsonb) || jsonb_build_object('title', $1::text)) where slug = 'contact'`, [title])
const publications = async () => (await sql<{ n: number }>(`select count(*)::int as n from publications`))[0]!.n

beforeAll(async () => {
  pg.db = await migratedPglite()
  owner = (await sql<{ id: string }>(`insert into admin_users (email, password_hash) values ('owner@test', 'x') returning id`))[0]!.id
  banner = (
    await sql<{ id: string }>(
      `select b.id from blocks b join pages p on p.id = b.page_id
        where p.slug = 'about' and b.type = 'cta_banner' and b.deleted_at is null limit 1`,
    )
  )[0]!.id
  bannerText = (await sql<{ content: Record<string, unknown> }>(
    `select content from block_translations where block_id = $1 and locale = 'en'`,
    [banner],
  ))[0]!.content
  contactSeo = (await sql<{ seo: unknown }>(`select seo from pages where slug = 'contact'`))[0]!.seo

  const published = await publishDrafts({ actorId: owner, note: 'v1' })
  if (!published.ok) throw new Error(JSON.stringify(published))
})

beforeEach(async () => {
  await setBanner(bannerText)
  await sql(`update pages set seo = $1, status = 'published' where slug = 'contact'`, [JSON.stringify(contactSeo)])
})

afterAll(async () => {
  await pg.db?.close()
})

describe('publish this page', () => {
  it("puts one page's drafts live and leaves the drafts of every other page where they are", async () => {
    await setBanner({ ...bannerText, title: 'Only the about page changed' })
    await retitleContact('A draft title for contact')
    const contactBefore = await livePage('contact')

    const plan = await planPages({ pages: ['about'] })
    expect(plan).toMatchObject({ unchanged: false, problems: [], pages: [{ slug: 'about', action: 'update' }] })
    expect(plan!.areas.map((area) => area.label)).toEqual(['/about'])
    expect(plan!.elsewhere.map((area) => area.label)).toContain('/contact')

    const outcome = await publishPages({ selection: { pages: ['about'] }, actorId: owner })
    expect(outcome).toMatchObject({ ok: true, unchanged: false, scope: { pages: ['about'], posts: [] } })

    const about = await livePage('about')
    expect(about!.blocks.find((block) => block.id === banner)!.content.title).toBe('Only the about page changed')
    expect(await livePage('contact')).toEqual(contactBefore)
    const [row] = await sql<{ scope: unknown; note: string }>(`select scope, note from publications order by version desc limit 1`)
    expect(row).toEqual({ scope: { pages: ['about'], posts: [] }, note: 'Published /about' })
  })

  it('carries the redirects with it, less one that leads to a page it leaves off the site', async () => {
    await sql(`insert into redirects (from_path, to_path) values ('/a6-old-about', '/about'), ('/a6-old-new', '/a6-unpublished')`)
    const [draft] = await sql<{ id: string }>(`insert into pages (slug, status) values ('a6-unpublished', 'published') returning id`)
    await sql(`insert into blocks (page_id, type, position) values ($1, 'metrics', 1000)`, [draft!.id])
    await setBanner({ ...bannerText, title: 'About, with a redirect' })

    const outcome = await publishPages({ selection: { pages: ['about'] }, actorId: owner })
    expect(outcome).toMatchObject({ ok: true })
    const live = (await sql<{ payload: { locales: Record<string, { redirects?: { from: string; to: string }[] }> } }>(
      `select payload from publications order by version desc limit 1`,
    ))[0]!.payload.locales
    expect(live.en!.redirects).toEqual([{ from: '/a6-old-about', to: '/about', permanent: true }])
    expect(live.ru!.redirects).toEqual([{ from: '/ru/a6-old-about', to: '/ru/about', permanent: true }])
    await sql(`delete from redirects where from_path like '/a6-%'`)
    await sql(`delete from pages where id = $1`, [draft!.id])
  })

  it('refuses the page when its drafts would break the site, as a full publish does, and records nothing', async () => {
    await setBanner({ ...bannerText, title: '' })
    const before = await publications()

    const plan = await planPages({ pages: ['about'] })
    expect(plan!.problems).toEqual([expect.objectContaining({ path: expect.stringMatching(/^about\/.+\/en\/title$/) })])
    const full = await publishDrafts({ actorId: owner })
    expect(full).toMatchObject({ ok: false })

    const outcome = await publishPages({ selection: { pages: ['about'] }, actorId: owner })
    expect(outcome).toMatchObject({ ok: false, reason: 'problems' })
    expect(await publications()).toBe(before)
  })

  it("isn't stopped by a broken draft on a page it doesn't take", async () => {
    await setBanner({ ...bannerText, title: '' })
    await retitleContact('Contact, renamed')

    const outcome = await publishPages({ selection: { pages: ['contact'] }, actorId: owner })
    expect(outcome).toMatchObject({ ok: true, unchanged: false })
    expect(JSON.stringify((await livePage('contact'))!.seo)).toContain('Contact, renamed')
  })

  it('takes a page made a draft off the site in one step, and says it has nothing to change twice', async () => {
    await sql(`update pages set status = 'draft' where slug = 'contact'`)

    const plan = await planPages({ pages: ['contact'] })
    expect(plan!.pages).toEqual([{ slug: 'contact', action: 'remove' }])
    const outcome = await publishPages({ selection: { pages: ['contact'] }, actorId: owner })
    expect(outcome).toMatchObject({ ok: true, unchanged: false })
    expect(await livePage('contact')).toBeUndefined()

    expect(await publishPages({ selection: { pages: ['contact'] }, actorId: owner })).toMatchObject({ ok: true, unchanged: true })
  })

  it('writes nothing when another publish landed after the person looked, checked under the lock', async () => {
    await setBanner({ ...bannerText, title: 'Looked at against an older version' })
    const looked = (await planPages({ pages: ['about'] }))!.live.version
    await retitleContact('Published by someone else meanwhile')
    await publishPages({ selection: { pages: ['contact'] }, actorId: owner })
    const before = await publications()

    const outcome = await publishPages({ selection: { pages: ['about'] }, actorId: owner, expectLive: looked })
    expect(outcome).toEqual({ ok: false, reason: 'moved', live: looked + 1 })
    expect(await publications()).toBe(before)
  })
})

describe('publishing a renamed page on its own', () => {
  type Live = {
    pages: { slug: string; canonical?: string }[]
    collections: { navigation: { data: { page: string } }[] }
    redirects?: { from: string; to: string }[]
  }
  const liveIn = async (locale: 'en' | 'ru') =>
    (await sql<{ payload: { locales: Record<string, Live> } }>(`select payload from publications order by version desc limit 1`))[0]!
      .payload.locales[locale]!
  const slugs = (live: Live) => live.pages.map((page) => page.slug)

  /** What Page settings does to a published page given a new address: the menu follows, and the old address redirects. */
  async function rename(from: string, to: string, redirect = true) {
    await sql(`update pages set slug = $2 where slug = $1`, [from, to])
    await sql(`update entries set data = jsonb_set(data, '{page}', to_jsonb($2::text)) where collection = 'navigation' and data->>'page' = $1`, [from, to])
    if (redirect) await sql(`insert into redirects (from_path, to_path, permanent) values ($1, $2, true)`, [`/${from}`, `/${to}`])
  }

  beforeEach(async () => {
    await publishDrafts({ actorId: owner, replaceRestore: true })
  })
  afterEach(async () => {
    await sql(`delete from redirects where from_path in ('/about', '/contact')`)
    await sql(`update pages set slug = 'about' where slug = 'a1-me'`)
    await sql(`update entries set data = jsonb_set(data, '{page}', '"about"') where collection = 'navigation' and data->>'page' = 'a1-me'`)
    await publishDrafts({ actorId: owner, replaceRestore: true })
  })

  it('takes the old address off with it, in every language, and sends its readers on', async () => {
    await rename('about', 'a1-me')

    const plan = await planPages({ pages: ['a1-me'] })
    expect(plan!.pages).toEqual([
      { slug: 'a1-me', action: 'add' },
      { slug: 'about', action: 'remove' },
    ])
    const outcome = await publishPages({ selection: { pages: ['a1-me'] }, actorId: owner })
    expect(outcome).toMatchObject({ ok: true, unchanged: false, scope: { pages: ['a1-me', 'about'], posts: [] } })

    for (const locale of ['en', 'ru'] as const) {
      const live = await liveIn(locale)
      const at = (slug: string) => (locale === 'en' ? `/${slug}` : `/ru/${slug}`)
      expect(slugs(live)).toContain('a1-me')
      expect(slugs(live)).not.toContain('about')
      expect(live.redirects).toContainEqual({ from: at('about'), to: at('a1-me'), permanent: true })
    }
  })

  it('moves the live menu with it, so the page keeps its item', async () => {
    const before = (await liveIn('en')).collections.navigation.map((row) => row.data.page)
    expect(before).toContain('about')
    await rename('about', 'a1-me', false)
    await publishPages({ selection: { pages: ['a1-me'] }, actorId: owner })
    const after = (await liveIn('en')).collections.navigation.map((row) => row.data.page)
    expect(after).toEqual(before.map((page) => (page === 'about' ? 'a1-me' : page)))
  })

  it('keeps the page’s card in the live work lists', async () => {
    const [list] = await sql<{ id: string }>(
      `insert into blocks (page_id, type, position) select id, 'work_index', 80000 from pages where slug = 'contact' returning id`,
    )
    await sql(`insert into block_translations (block_id, locale, content, status) values ($1, 'en', $2, 'ready')`, [
      list!.id,
      JSON.stringify({ ...workIndexBlock.defaults.content, items: [{ page: 'about' }] }),
    ])
    await publishDrafts({ actorId: owner, replaceRestore: true })

    await rename('about', 'a1-me')
    await publishPages({ selection: { pages: ['a1-me'] }, actorId: owner })
    for (const locale of ['en', 'ru'] as const) {
      const contact = (await liveIn(locale)).pages.find((page) => page.slug === 'contact') as unknown as {
        blocks: { id: string; content: { items: unknown } }[]
      }
      expect(contact.blocks.find((block) => block.id === list!.id)?.content.items).toEqual([{ page: 'a1-me' }])
    }
    await sql(`update blocks set deleted_at = now() where id = $1`, [list!.id])
  })

  it('moves the Russian links to a Lab page too, though Russian doesn’t carry the page', async () => {
    const [lab] = await sql<{ id: string }>(`insert into pages (slug, status) values ('lab/old-name', 'published') returning id`)
    const [block] = await sql<{ id: string }>(
      `insert into blocks (page_id, type, position) select $1, type, 1000 from blocks where id = $2 returning id`,
      [lab!.id, banner],
    )
    await sql(
      `insert into block_translations (block_id, locale, content, status)
       select $1, locale, content, status from block_translations where block_id = $2`,
      [block!.id, banner],
    )
    const [item] = await sql<{ id: string }>(
      `insert into entries (collection, slug, position, data) values ('navigation', 'old-name', 90000, '{"page": "lab/old-name"}') returning id`,
    )
    await sql(`insert into entry_translations (entry_id, locale, data) values ($1, 'en', '{"label": "Exhibit"}'), ($1, 'ru', '{"label": "Экспонат"}')`, [item!.id])
    await publishDrafts({ actorId: owner })
    expect(slugs(await liveIn('en'))).toContain('lab/old-name')
    expect(slugs(await liveIn('ru'))).not.toContain('lab/old-name')

    await rename('lab/old-name', 'lab/new-name', false)
    await publishPages({ selection: { pages: ['lab/new-name'] }, actorId: owner })
    for (const locale of ['en', 'ru'] as const) {
      const menu = (await liveIn(locale)).collections.navigation.map((row) => row.data.page)
      expect(menu, locale).toContain('lab/new-name')
      expect(menu, locale).not.toContain('lab/old-name')
    }
    await sql(`delete from entries where id = $1`, [item!.id])
    await sql(`delete from pages where id = $1`, [lab!.id])
  })

  it('leaves the old address up, with no redirect over it, while only another page is published', async () => {
    await rename('about', 'a1-me')
    await retitleContact('Contact, beside a rename')
    await publishPages({ selection: { pages: ['contact'] }, actorId: owner })
    const live = await liveIn('en')
    expect(slugs(live)).toContain('about')
    expect(slugs(live)).not.toContain('a1-me')
    expect(live.redirects ?? []).toEqual([])
  })

  it('takes the page off at its old address when it was renamed and then made a draft', async () => {
    await rename('about', 'a1-me')
    await sql(`update pages set status = 'draft' where slug = 'a1-me'`)
    const plan = await planPages({ pages: ['a1-me'] })
    expect(plan!.pages).toEqual([{ slug: 'about', action: 'remove' }])
    await sql(`update pages set status = 'published' where slug = 'a1-me'`)
  })
})

describe('publishing a page that took in another one’s sections', () => {
  it('leaves the other page to its own publish while it is in the Trash', async () => {
    const [contact] = await sql<{ id: string }>(`select id from pages where slug = 'contact'`)
    const [about] = await sql<{ id: string }>(`select id from pages where slug = 'about'`)
    const moved = await sql<{ id: string }>(`select id from blocks where page_id = $1 and deleted_at is null`, [about!.id])
    await sql(`update blocks set page_id = $1, position = position + 90000 where page_id = $2`, [contact!.id, about!.id])
    await sql(`update pages set deleted_at = now() where id = $1`, [about!.id])

    const plan = await planPages({ pages: ['contact'] })
    expect(plan!.pages).toEqual([{ slug: 'contact', action: 'update' }])

    await sql(`update pages set deleted_at = null where id = $1`, [about!.id])
    await sql(`update blocks set page_id = $1, position = position - 90000 where id::text = any($2::text[])`, [
      about!.id,
      moved.map((row) => row.id),
    ])
  })
})

describe('publishing a page over a restore', () => {
  it('keeps the restore on record, so putting every draft back is still asked about', async () => {
    await setBanner({ ...bannerText, title: 'Before the restore' })
    await publishDrafts({ actorId: owner, replaceRestore: true })
    const taken = (await liveDocument())!.version
    await setBanner({ ...bannerText, title: 'What the restore takes off' })
    await publishDrafts({ actorId: owner })
    const restored = await restorePublication({ version: taken, expectLive: taken + 1, actorId: owner })
    expect(restored).toMatchObject({ ok: true, unchanged: false })

    await retitleContact('One page, over the restore')
    const page = await publishPages({ selection: { pages: ['contact'] }, actorId: owner })
    expect(page).toMatchObject({ ok: true, unchanged: false, version: taken + 3 })

    expect((await liveDocument())!.restoredFrom).toBe(taken)
    expect((await planPublish()).live).toMatchObject({ version: taken + 3, restoredFrom: taken })
    expect(await publishDrafts({ actorId: owner })).toEqual({
      ok: false,
      restoreLive: { version: taken + 3, restoredFrom: taken },
    })

    // Told to, it does, and the restore is over.
    expect(await publishDrafts({ actorId: owner, replaceRestore: true })).toMatchObject({ ok: true, unchanged: false })
    expect((await liveDocument())!.restoredFrom).toBeNull()
  })
})

// Last: it numbers versions by hand, past the ones a publish would give next.
describe('the live document', () => {
  it('builds on version 100 once it is out, not on version 99', async () => {
    await sql(
      `insert into publications (version, payload, locales, checksum) overriding system value
       select n, payload, locales, 'version ' || n from publications, unnest(array[99, 100]) as n
        where version = (select max(version) from publications)`,
    )
    expect(await liveDocument()).toMatchObject({ version: 100, checksum: 'version 100' })
  })
})
