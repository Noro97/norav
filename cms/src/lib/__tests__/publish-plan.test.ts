import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { PGlite } from '@electric-sql/pglite'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

/**
 * The publish dialog's preview, through the real route, on a real Postgres:
 * every migration applied to an in-memory PGlite. Only the session is faked.
 */
const pg = vi.hoisted(() => ({ db: null as PGlite | null }))
const requireUser = vi.hoisted(() => vi.fn())

vi.mock('@/lib/db', () => {
  const query = async (sql: string, params?: unknown[]) => (await pg.db!.query(sql, params)).rows
  return { query, queryOne: async (sql: string, params?: unknown[]) => (await query(sql, params))[0] }
})
vi.mock('@/lib/auth', () => ({ requireUser, clientIp: () => '127.0.0.1' }))

const MIGRATIONS = join(process.cwd(), '..', 'db', 'migrations')
const SNAPSHOT = JSON.parse(readFileSync(join(process.cwd(), '..', 'src', 'content', 'snapshot.en.json'), 'utf8'))
const HERO = SNAPSHOT.pages.find((page: { slug: string }) => page.slug === 'home').blocks[0].content

const { GET: plan, POST: publish } = await import('@/app/api/admin/publish/route')

const sql = async <T = Record<string, unknown>>(text: string, params?: unknown[]) =>
  (await pg.db!.query<T>(text, params)).rows

const read = async (response: Response) => ({ status: response.status, body: await response.json() })
const doPlan = async () => read(await plan(new Request('https://cms.test/api/admin/publish')))
const doPublish = async () =>
  read(
    await publish(
      new Request('https://cms.test/api/admin/publish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      }),
    ),
  )
const publicationCount = async () => (await sql<{ n: number }>(`select count(*)::int as n from publications`))[0]!.n

let heroId: string
let pageId: string

const setSub = (sub: string) =>
  sql(`update block_translations set content = $2 where block_id = $1 and locale = 'en'`, [
    heroId,
    JSON.stringify({ ...HERO, sub }),
  ])

beforeAll(async () => {
  vi.stubEnv('SITE_DEPLOY_HOOK_URL', '')
  pg.db = new PGlite()
  for (const file of readdirSync(MIGRATIONS).filter((f) => f.endsWith('.sql')).sort()) {
    await pg.db.exec(readFileSync(join(MIGRATIONS, file), 'utf8'))
  }
  const [owner] = await sql<{ id: string }>(
    `insert into admin_users (email, password_hash) values ('owner@test', 'x') returning id`,
  )
  requireUser.mockResolvedValue({ user: { id: owner!.id } })

  const [page] = await sql<{ id: string }>(`insert into pages (slug, status) values ('home', 'published') returning id`)
  pageId = page!.id
  const [block] = await sql<{ id: string }>(
    `insert into blocks (page_id, type, position, anchor_id) values ($1, 'hero', 1000, 'hero') returning id`,
    [pageId],
  )
  heroId = block!.id
  await sql(`insert into block_translations (block_id, locale, content, status) values ($1, 'en', '{}', 'ready')`, [
    heroId,
  ])
  await setSub('The first sentence.')
})

afterAll(async () => {
  vi.unstubAllEnvs()
  await pg.db?.close()
})

describe('the publish preview', () => {
  it('refuses anyone who is not signed in', async () => {
    const refused = new Response(null, { status: 401 })
    requireUser.mockResolvedValueOnce({ response: refused })
    expect(await plan(new Request('https://cms.test/api/admin/publish'))).toBe(refused)
  })

  it('offers version 1 of everything before anything has been published', async () => {
    const { status, body } = await doPlan()
    expect(status).toBe(200)
    expect(body.data).toMatchObject({ live: null, next: 1, unchanged: false, problems: [] })
    expect(body.data.areas).toEqual([expect.objectContaining({ label: 'The whole site', kind: 'added' })])
  })

  it('says there is nothing to publish once the drafts are live', async () => {
    expect((await doPublish()).status).toBe(200)
    const { body } = await doPlan()
    expect(body.data).toMatchObject({ next: 2, unchanged: true, areas: [], problems: [] })
    expect(body.data.live).toMatchObject({ version: 1, restoredFrom: null })
    expect(Date.parse(body.data.live.publishedAt)).not.toBeNaN()
  })

  it('names the field a saved edit changes, before and after, and publishes nothing', async () => {
    await setSub('A better first sentence.')
    const { body } = await doPlan()
    expect(body.data).toMatchObject({ next: 2, unchanged: false, problems: [] })
    expect(body.data.areas).toEqual([
      expect.objectContaining({
        label: '/',
        kind: 'changed',
        sample: [{ path: 'hero · content.sub', before: 'The first sentence.', after: 'A better first sentence.' }],
      }),
    ])
    expect(await publicationCount()).toBe(1)
  })

  it('lists why a publish would be refused, with the address the publish route gives', async () => {
    await sql(`update block_translations set content = '{"sub": 7}' where block_id = $1 and locale = 'en'`, [heroId])
    const { body } = await doPlan()
    expect(body.data.unchanged).toBe(false)
    expect(body.data.areas).toEqual([])
    expect(body.data.problems.length).toBeGreaterThan(0)
    expect(body.data.problems[0].path).toMatch(/^home\/hero\/en\//)
    expect(await publicationCount()).toBe(1)
  })
})
