import type { PGlite } from '@electric-sql/pglite'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { adminRequest, migratedDatabase, read } from '@/test/routes'
import { snapshotHero } from '@/test/pglite-db'
import type { CheckName, Dashboard } from '../dashboard'
import type { HealthCheck } from '../health'

/**
 * The dashboard through its real route, on a real Postgres: each check finds
 * what it should in content made for it, and names the place that fixes it.
 * Only the session is faked. The database is in memory and this file's own,
 * so every test starts by emptying the content tables.
 */
const pg = vi.hoisted(() => ({ db: null as PGlite | null }))
const requireUser = vi.hoisted(() => vi.fn())

vi.mock('@/lib/db', async () => (await import('@/test/pglite-db')).dbOver(() => pg.db!))
vi.mock('@/lib/auth', () => ({ requireUser, clientIp: () => '127.0.0.1' }))

const { GET } = await import('@/app/api/admin/dashboard/route')
const { POST: publish } = await import('@/app/api/admin/publish/route')
const { viewOfChange } = await import('../dashboard')

const sql = async <T = Record<string, unknown>>(text: string, values?: unknown[]) =>
  (await pg.db!.query<T>(text, values)).rows
const insert = async (text: string, values?: unknown[]) =>
  (await sql<{ id: string }>(`${text} returning id::text`, values))[0]!.id

const HERO = snapshotHero()
const LISTING = { title: 'A title', description: 'A description', ogImage: '/og.png' }

async function readIt(): Promise<Dashboard> {
  const { status, body } = await read(await GET(adminRequest('/api/admin/dashboard')))
  expect(status).toBe(200)
  return body.data
}

async function check(name: CheckName): Promise<HealthCheck> {
  const found = (await readIt()).health[name]
  if (!found) throw new Error(`${name} could not be read`)
  return found
}

async function doPublish(note?: string) {
  const answer = await read(await publish(adminRequest('/api/admin/publish', 'POST', note ? { note } : {})))
  expect(answer.status).toBe(200)
}

const addPage = (slug: string, seo: unknown = { en: LISTING }, status = 'published') =>
  insert(`insert into pages (slug, status, seo) values ($1, $2, $3)`, [slug, status, JSON.stringify(seo)])

async function addHero(pageId: string, content: Record<string, unknown> = {}, anchor: string | null = null) {
  const id = await insert(`insert into blocks (page_id, type, position, anchor_id) values ($1, 'hero', 1000, $2)`, [
    pageId,
    anchor,
  ])
  await sql(`insert into block_translations (block_id, locale, content, status) values ($1, 'en', $2, 'ready')`, [
    id,
    JSON.stringify({ ...HERO, primaryHref: '/', secondaryHref: '', ...content }),
  ])
  return id
}

const addMedia = (name: string, alt: unknown = {}) =>
  insert(`insert into media (storage_key, url, mime, name, alt) values ($1, $2, 'image/png', $1, $3)`, [
    name,
    `https://files.test/${name}`,
    JSON.stringify(alt),
  ])

async function addPost(slug: string, body: string) {
  const id = await insert(
    `insert into posts (slug, status, published_at) values ($1, 'published', now() - interval '1 day')`,
    [slug],
  )
  await sql(
    `insert into post_translations (post_id, locale, title, excerpt, body_html) values ($1, 'en', 'A post', '', $2)`,
    [id, body],
  )
  return id
}

let homeId: string
let heroId: string

beforeAll(async () => {
  vi.stubEnv('SITE_DEPLOY_HOOK_URL', '')
  pg.db = await migratedDatabase()
  const ownerId = await insert(`insert into admin_users (email, password_hash) values ('owner@test', 'x')`)
  requireUser.mockResolvedValue({ user: { id: ownerId } })
})

beforeEach(async () => {
  await sql(
    `truncate pages, blocks, block_translations, entries, entry_translations, posts, post_translations, media,
              redirects, revisions, publications, audit_log, publish_schedules, translation_reviews
       restart identity cascade`,
  )
  homeId = await addPage('home')
  heroId = await addHero(homeId, {}, 'hero')
})

afterAll(async () => {
  vi.unstubAllEnvs()
  await pg.db?.close()
})

describe('the dashboard', () => {
  it('refuses anyone who is not signed in', async () => {
    const refused = new Response(null, { status: 401 })
    requireUser.mockResolvedValueOnce({ response: refused })
    expect(await GET(adminRequest('/api/admin/dashboard'))).toBe(refused)
  })

  it('shows what is live with its note, and which pages the drafts change', async () => {
    await doPublish('First words')
    expect((await readIt()).publishing).toMatchObject({
      live: { version: 1, note: 'First words' },
      next: 2,
      unchanged: true,
      changes: [],
      problems: [],
    })

    await sql(`update block_translations set content = content || '{"sub": "New words."}' where block_id = $1`, [heroId])
    expect((await readIt()).publishing).toMatchObject({
      unchanged: false,
      changes: [{ label: '/', kind: 'changed', view: { kind: 'page', slug: 'home' } }],
    })
  })

  it('leads from a change to the redirects to their screen', () => {
    expect(viewOfChange('Redirects')).toEqual({ kind: 'redirects' })
  })

  it('names why the drafts would not publish', async () => {
    await sql(`update block_translations set content = '{"sub": 7}' where block_id = $1`, [heroId])
    const { publishing } = await readIt()
    expect(publishing?.changes).toEqual([])
    expect(publishing?.problems[0]?.path).toMatch(/^home\/hero\/en\//)
  })

  it('lists the last ten changes, linked, without their detail or address', async () => {
    for (let index = 0; index < 12; index += 1) {
      await sql(
        `insert into audit_log (action, entity_type, entity_id, diff, ip)
         values ('page.update', 'page', $1, '{"private": 1}', '10.0.0.1')`,
        [homeId],
      )
    }
    const { activity } = await readIt()
    expect(activity).toHaveLength(10)
    expect(activity![0]!.item).toEqual({ label: '/', link: { kind: 'page', slug: 'home' } })
    expect(JSON.stringify(activity)).not.toMatch(/private|10\.0\.0\.1/)
  })

  it('measures the last ten publications, oldest first', async () => {
    for (let index = 0; index < 11; index += 1) {
      await sql(`update block_translations set content = content || $2::jsonb where block_id = $1`, [
        heroId,
        JSON.stringify({ sub: `Words ${index}` }),
      ])
      await doPublish()
    }
    const { budget } = await readIt()
    expect(budget!.points.map((point) => point.version)).toEqual([2, 3, 4, 5, 6, 7, 8, 9, 10, 11])
    expect(budget!.points[0]).toMatchObject({ page: { slug: 'home' } })
    for (const point of budget!.points) {
      expect(point.shell.share).toBeGreaterThan(0)
      expect(point.shell.share).toBeLessThan(1)
    }
  })

  it('reports the deployment as /api/health does', async () => {
    const { GET: health } = await import('@/app/api/health/route')
    const { body } = await read(await health())
    expect(body).toEqual({ status: 'ok', ...(await readIt()).system })
  })

  it('shows the rest when one part cannot be read', async () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {})
    await sql(`alter table audit_log rename to audit_log_away`)
    try {
      const { health, activity, publishing } = await readIt()
      expect(activity).toBeNull()
      expect(health.failures).toBeNull()
      expect(health.links).toEqual({ total: 0, items: [] })
      expect(publishing?.next).toBe(1)
    } finally {
      await sql(`alter table audit_log_away rename to audit_log`)
      quiet.mockRestore()
    }
  })
})

describe('content health', () => {
  it('finds nothing to fix in content that is whole', async () => {
    const { health } = await readIt()
    for (const name of ['links', 'alt', 'listings', 'shareImages', 'hidden', 'unused', 'leaving', 'failures'] as const) {
      expect(health[name], name).toEqual({ total: 0, items: [] })
    }
  })

  it('finds a picture with no alt text, even when the drafts do not build', async () => {
    const described = await addMedia('described.png', { en: 'A map', ru: 'Карта' })
    const bare = await addMedia('bare.png', { en: 'A map' })
    await addPage('a', { en: { ...LISTING, ogImage: `media:${described}` } })
    await addPage('b', {
      en: { ...LISTING, ogImage: `media:${bare}` },
      ru: { ...LISTING, ogImage: `media:${bare}` },
    })
    const expected = {
      total: 1,
      items: [
        expect.objectContaining({ label: 'bare.png', locales: ['ru'], fix: { view: { kind: 'media', id: bare } } }),
      ],
    }
    expect(await check('alt')).toEqual(expected)

    await sql(`update block_translations set content = '{"sub": 7}' where block_id = $1`, [heroId])
    expect(await check('alt')).toEqual(expected)
  })

  it('counts translations that are missing and behind English', async () => {
    const otherId = await addHero(await addPage('other'))
    await sql(
      `insert into block_translations (block_id, locale, content, status) values ($1, 'ru', '{"sub": "Слова"}', 'stale')`,
      [otherId],
    )
    const { items, total } = await check('translations')
    expect(items).toEqual([
      expect.objectContaining({ key: 'ru:missing', label: 'Russian', fix: { view: { kind: 'translations' } } }),
      expect.objectContaining({ key: 'ru:stale', detail: '1 item behind English' }),
    ])
    const { GET: matrix } = await import('@/app/api/admin/translations/route')
    const counted = await read(await matrix(adminRequest('/api/admin/translations?count')))
    expect(total).toBe(counted.body.data.needsWork)
  })

  it('finds a page search has too little to say about, in the language it is short in', async () => {
    await addHero(await addPage('bare', {}))
    await addHero(await addPage('half', { en: LISTING, ru: { title: 'Название' } }))
    await addPage('empty', {})
    await addPage('drafted', {}, 'draft')
    await addPage('site', {})
    await sql(`insert into pages (slug, status, noindex) values ('unlisted', 'published', true)`)
    expect((await check('listings')).items).toEqual([
      expect.objectContaining({
        label: '/bare',
        detail: 'No search title or search description',
        locales: ['en'],
        fix: { reveal: { kind: 'seo', slug: 'bare', locale: 'en', field: 'title' } },
      }),
      expect.objectContaining({
        label: '/half',
        detail: 'No search description',
        locales: ['ru'],
        fix: { reveal: { kind: 'seo', slug: 'half', locale: 'ru', field: 'description' } },
      }),
    ])
  })

  it('lists a page with no share image once, with the languages it has none in', async () => {
    const words = { title: 'A title', description: 'A description' }
    await addHero(await addPage('plain', { en: words, ru: words }))
    expect(await check('shareImages')).toEqual({
      total: 1,
      items: [
        expect.objectContaining({
          label: '/plain',
          locales: ['en', 'ru'],
          fix: { reveal: { kind: 'seo', slug: 'plain', locale: 'en', field: 'image' } },
        }),
      ],
    })
  })

  it('finds links to a missing page, a missing anchor and a deleted post, and where each is typed', async () => {
    const otherId = await addHero(await addPage('other'), { primaryHref: '/nowhere', secondaryHref: '/#gone' })
    const gone = await addPost('gone', '<p>Text</p>')
    await sql(`update posts set deleted_at = now() where id = $1`, [gone])
    const postId = await addPost(
      'kept',
      '<p><a href="/writing/gone">old</a> <a href="/other">fine</a> <a href="#top">up</a></p>',
    )

    const { items, total } = await check('links')
    expect(total).toBe(4)
    expect(items.map((item) => [item.label, item.detail])).toEqual([
      ['Hero on /other', expect.stringContaining('Nothing on the site answers at /nowhere.')],
      ['Hero on /other', expect.stringContaining('/ has no section called #gone.')],
      ['Post · kept', 'Text: Nothing on the site answers at /writing/gone.'],
      ['Post · kept', 'Text: The text has no place called #top.'],
    ])
    expect(items[0]!.fix).toEqual({
      reveal: { kind: 'section', slug: 'other', id: otherId, locale: 'en', field: 'primaryHref' },
    })
    expect(items[2]!.fix).toEqual({ reveal: { kind: 'post', id: postId, locale: 'en' } })
  })

  it('finds a menu item whose page is gone, a redirect to nowhere and a canonical that leads nowhere', async () => {
    const entryId = await insert(
      `insert into entries (collection, slug, position, data) values ('navigation', 'old', 1, '{"page": "gone", "external": ""}'),
         ('navigation', 'lab', 2, '{"page": "gone", "external": "/lab/"}')`,
    )
    await sql(`insert into redirects (from_path, to_path) values ('/was', '/gone')`)
    await sql(`update pages set canonical = '/gone' where id = $1`, [homeId])
    expect((await check('links')).items).toEqual([
      expect.objectContaining({
        detail: expect.stringContaining('There is no page at /gone.'),
        fix: { reveal: { kind: 'row', collection: 'navigation', id: entryId, locale: 'en', field: 'page' } },
      }),
      expect.objectContaining({ label: 'Redirect from /was', fix: { view: { kind: 'redirects' } } }),
      expect.objectContaining({ label: '/', fix: { reveal: { kind: 'seo', slug: 'home' } } }),
    ])
  })

  it('leaves out a broken link nobody can meet', async () => {
    const hidden = await addHero(await addPage('other'), { primaryHref: '/nowhere' })
    await sql(`update blocks set is_visible = false where id = $1`, [hidden])
    await addHero(await addPage('drafted', {}, 'draft'), { primaryHref: '/nowhere' })
    expect((await check('links')).total).toBe(0)
  })

  it('finds a file nothing uses, and not one a page does', async () => {
    const used = await addMedia('used.png')
    const spare = await addMedia('spare.png')
    await sql(`update pages set seo = $2 where id = $1`, [
      homeId,
      JSON.stringify({ en: { ...LISTING, ogImage: `media:${used}` } }),
    ])
    expect(await check('unused')).toEqual({
      total: 1,
      items: [expect.objectContaining({ label: 'spare.png', fix: { view: { kind: 'media', id: spare } } })],
    })
  })

  it('counts every unused file and lists the first thirty', async () => {
    await sql(
      `insert into media (storage_key, url, mime)
       select 'f' || n, 'https://files.test/f' || n, 'image/png' from generate_series(1, 34) n`,
    )
    const { total, items } = await check('unused')
    expect(total).toBe(34)
    expect(items).toHaveLength(30)
  })

  it('warns of a file in its last week in the trash', async () => {
    const trashed = async (name: string, days: number) =>
      sql(`update media set deleted_at = now() - make_interval(days => $2) where id = $1`, [await addMedia(name), days])
    await trashed('soon.png', 26)
    await trashed('fresh.png', 5)
    await trashed('past.png', 31)
    expect(await check('leaving')).toEqual({
      total: 1,
      items: [
        expect.objectContaining({
          label: 'soon.png',
          detail: 'Leaves the trash in 4 days',
          fix: { view: { kind: 'media', section: 'trash' } },
        }),
      ],
    })
  })

  it('finds a section hidden over a month ago, whatever was saved in it since', async () => {
    const otherId = await addHero(await addPage('other'))
    await sql(`update blocks set is_visible = false where id = any($1::uuid[])`, [[heroId, otherId]])
    const keep = (id: string, isVisible: boolean, days: number) =>
      sql(
        `insert into revisions (entity_type, entity_id, entity_key, data, created_at)
         values ('block', $1, 'settings', $2, now() - make_interval(days => $3))`,
        [id, JSON.stringify({ isVisible, settings: {}, anchorId: null }), days],
      )
    await keep(otherId, true, 45)
    await keep(otherId, false, 2)
    await keep(heroId, true, 40)
    await keep(heroId, false, 12)
    await keep(heroId, true, 10)
    expect(await check('hidden')).toEqual({
      total: 1,
      items: [
        expect.objectContaining({
          label: 'Hero on /other',
          detail: 'Hidden for 45 days',
          fix: { reveal: { kind: 'section', slug: 'other', id: otherId } },
        }),
      ],
    })
  })

  it('counts the quiet failures since the last publish only', async () => {
    const fail = (action: string, ago: string) =>
      sql(`insert into audit_log (action, diff, created_at) values ($1, '{}', now() - $2::interval)`, [action, ago])
    await doPublish()
    await sql(`update publications set published_at = now() - interval '1 hour'`)
    await fail('media.purge.failed', '2 hours')
    await fail('media.purge.failed', '10 minutes')
    await fail('audit.failed', '5 minutes')
    await fail('audit.failed', '4 minutes')
    expect(await check('failures')).toEqual({
      total: 3,
      items: [
        expect.objectContaining({
          detail: '2 changes did not reach the audit log',
          fix: { view: { kind: 'audit' } },
        }),
        expect.objectContaining({ detail: '1 retired file could not be deleted from storage' }),
      ],
    })
  })
})
