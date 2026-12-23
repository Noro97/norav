import type { PGlite } from '@electric-sql/pglite'
import type { Snapshot } from '@norav/content-schema'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { adminRequest, migratedDatabase, read } from '@/test/routes'
import { scopeSnapshot, typesReading } from '@/lib/preview-scope'

/**
 * The panel's preview keys through the real routes, on a real Postgres: scoped
 * to a page, renewed while the panel is open, worth nothing once it closes.
 */
const pg = vi.hoisted(() => ({ db: null as PGlite | null }))
const requireUser = vi.hoisted(() => vi.fn())

vi.mock('@/lib/db', async () => (await import('@/test/pglite-db')).dbOver(() => pg.db!))
vi.mock('@/lib/auth', () => ({ requireUser, clientIp: () => '127.0.0.1' }))

const { POST: mint, PATCH: renew, DELETE: revoke } = await import('@/app/api/admin/preview/route')
const { GET: draftFor, OPTIONS: preflight } = await import('@/app/api/public/preview/route')

const sql = async <T = Record<string, unknown>>(text: string, values?: unknown[]) =>
  (await pg.db!.query<T>(text, values)).rows

let owner = ''
let stranger = ''

const call = {
  mint: async (body: Record<string, unknown>) => read(await mint(adminRequest('/api/admin/preview', 'POST', body))),
  renew: async (token: string) => read(await renew(adminRequest('/api/admin/preview', 'PATCH', { token }))),
  revoke: async (token: string) => read(await revoke(adminRequest('/api/admin/preview', 'DELETE', { token }))),
  draft: async (token: string) =>
    draftFor(new Request('https://cms.test/api/public/preview?locale=en', { headers: { Authorization: `Bearer ${token}` } })),
}

const scopeOf = async () =>
  (await sql<{ scope: string | null; minutes: number }>(
    `select scope, (extract(epoch from (expires_at - now())) / 60)::float8 as minutes from preview_tokens order by created_at desc limit 1`,
  ))[0]

beforeAll(async () => {
  pg.db = await migratedDatabase()
  const [a] = await sql<{ id: string }>(`insert into admin_users (email, password_hash) values ('owner@a4.test', 'x') returning id`)
  const [b] = await sql<{ id: string }>(`insert into admin_users (email, password_hash) values ('other@a4.test', 'x') returning id`)
  owner = a!.id
  stranger = b!.id
  requireUser.mockResolvedValue({ user: { id: owner } })
})

afterAll(async () => {
  await pg.db?.close()
})

describe('the panel’s key', () => {
  it('names the page it was opened for, lasts ten minutes, and comes with the site and the path to frame', async () => {
    const minted = await call.mint({ panel: true, page: 'work/merch' })
    expect(minted.status).toBe(200)
    expect(minted.body.data).toMatchObject({ path: '/work/merch', token: expect.any(String), site: expect.stringMatching(/^https?:\/\//) })
    const row = await scopeOf()
    expect(row?.scope).toBe('work/merch')
    expect(row?.minutes).toBeGreaterThan(9)
    expect(row?.minutes).toBeLessThanOrEqual(10)
  })

  it('opens the home page for an address that is not a slug, and hands out no key in the Preview button’s answer', async () => {
    const panel = await call.mint({ panel: true, page: '../admin' })
    expect(panel.body.data.path).toBe('')
    expect((await scopeOf())?.scope).toBe('home')

    const button = await call.mint({ page: 'about' })
    expect(button.body.data.token).toBeUndefined()
    expect(button.body.data.url).toMatch(/\/about\/#preview=/)
    expect((await scopeOf())?.scope).toBeNull()
  })

  it('opens the page that lists a collection at the section listing it, and the home page for one nothing lists', async () => {
    expect(typesReading('experience')).toContain('experience')
    expect(typesReading('navigation')).toEqual([])
    const menu = await call.mint({ panel: true, collection: 'navigation' })
    expect((await scopeOf())?.scope).toBe('home')
    expect(menu.body.data.focus).toBeNull()

    const page = async (slug: string) =>
      (
        await sql<{ id: string }>(
          `insert into pages (slug, status) values ($1, 'published') on conflict (slug) do update set slug = excluded.slug returning id`,
          [slug],
        )
      )[0]!
    const home = await page('home')
    const career = await page('experience')
    await sql(`insert into blocks (page_id, type, position) values ($1, 'experience', 1)`, [home.id])
    const [listing] = await sql<{ id: string }>(
      `insert into blocks (page_id, type, position) values ($1, 'experience', 2) returning id`,
      [career.id],
    )
    const rows = await call.mint({ panel: true, collection: 'experience' })
    expect(rows.body.data).toMatchObject({ scope: 'experience', path: '/experience', focus: listing!.id })
  })

  it('renews while the panel is open, for the person who opened it only, and is refused by the site once revoked', async () => {
    const { body } = await call.mint({ panel: true, page: 'about' })
    const token = body.data.token as string
    await sql(`update preview_tokens set expires_at = now() + interval '1 minute' where scope = 'about'`)

    const renewed = await call.renew(token)
    expect(renewed.status).toBe(200)
    expect(new Date(renewed.body.data.expiresAt).getTime()).toBeGreaterThan(Date.now() + 9 * 60_000)

    requireUser.mockResolvedValueOnce({ user: { id: stranger } })
    expect((await call.renew(token)).status).toBe(404)

    expect((await call.draft(token)).status).not.toBe(401)
    expect((await call.revoke(token)).status).toBe(200)
    expect((await call.draft(token)).status).toBe(401)
    expect((await call.renew(token)).status).toBe(404)
  })

  it('is read from a header the browser is told it may send, never from the address, which logs keep', async () => {
    const { body } = await call.mint({ panel: true, page: 'about' })
    const token = body.data.token as string
    const inAddress = await draftFor(new Request(`https://cms.test/api/public/preview?locale=en&token=${token}`))
    expect(inAddress.status).toBe(401)
    expect((await call.draft(token)).status).not.toBe(401)

    const answer = await preflight(new Request('https://cms.test/api/public/preview', { method: 'OPTIONS' }))
    expect(answer.headers.get('Access-Control-Allow-Headers')).toBe('Authorization')
  })

  it('never renews the Preview button’s key, nor one that already ran out', async () => {
    const button = await call.mint({ page: 'about' })
    const token = new URL(button.body.data.url).hash.replace('#preview=', '')
    expect((await call.renew(token)).status).toBe(404)

    const { body } = await call.mint({ panel: true, page: 'contact' })
    await sql(`update preview_tokens set expires_at = now() - interval '1 second' where scope = 'contact'`)
    expect((await call.renew(body.data.token)).status).toBe(404)
  })
})

describe('scopeSnapshot', () => {
  const page = (slug: string, title: string) => ({
    slug,
    seo: {},
    blocks: [{ id: `${slug}-1`, type: 'hero', anchorId: null, content: { title }, settings: {} }],
  })
  const snapshot = (pages: Snapshot['pages'], theme: string): Snapshot => ({
    version: 0,
    publishedAt: '',
    checksum: '',
    locale: 'en',
    settings: { theme },
    collections: { navigation: [] },
    pages,
  })
  const draft = snapshot([page('about', 'about draft'), page('home', 'home draft'), page('new', 'new draft'), page('site', 'footer draft')], 'draft')
  const published = snapshot([page('about', 'about live'), page('home', 'home live'), page('site', 'footer live')], 'live')

  it('shows its page and the chrome as drafted, every other page as published, and the drafted settings', () => {
    const scoped = scopeSnapshot(draft, published, 'home')
    expect(scoped.pages.map((each) => [each.slug, each.blocks[0]?.content.title])).toEqual([
      ['about', 'about live'],
      ['home', 'home draft'],
      ['site', 'footer draft'],
    ])
    expect(scoped.settings).toEqual({ theme: 'draft' })
  })

  it('shows the whole draft when nothing is published yet', () => {
    expect(scopeSnapshot(draft, null, 'home')).toBe(draft)
  })
})
