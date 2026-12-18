import type { PGlite } from '@electric-sql/pglite'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { migratedPglite } from '@/test/pglite-db'

/**
 * Publishing one page on top of the live site, on every migration's content:
 * only that page's drafts go live, checked exactly as a full publish is.
 */
const pg = vi.hoisted(() => ({ db: null as PGlite | null }))

vi.mock('@/lib/db', async () => (await import('@/test/pglite-db')).dbOver(() => pg.db!))

const { publishDrafts } = await import('../publish-run')
const { liveDocument, planPages, publishPages } = await import('../publish-pages')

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

  it('builds on version 10 once it is out, not on version 9', async () => {
    await sql(
      `insert into publications (version, payload, locales, checksum) overriding system value
       select n, payload, locales, 'version ' || n from publications, unnest(array[9, 10]) as n
        where version = (select max(version) from publications)`,
    )
    expect(await liveDocument()).toMatchObject({ version: 10, checksum: 'version 10' })
  })
})
