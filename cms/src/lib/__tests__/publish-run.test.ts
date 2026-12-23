import type { PGlite } from '@electric-sql/pglite'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { migratedPglite, snapshotHero } from '@/test/pglite-db'

/**
 * The publish path on a real Postgres: every migration applied to an in-memory
 * PGlite, and `lib/db` answering from it, transactions included. Only the
 * session and, where a test says so, the deploy hook's `fetch` are faked.
 */
const pg = vi.hoisted(() => ({ db: null as PGlite | null }))
const requireUser = vi.hoisted(() => vi.fn())

vi.mock('@/lib/db', async () => (await import('@/test/pglite-db')).dbOver(() => pg.db!))
vi.mock('@/lib/auth', () => ({ requireUser, clientIp: () => '127.0.0.1' }))

const { publishDrafts } = await import('../publish-run')
const { buildPublication } = await import('../publish')
const { restorePublication } = await import('../publish-restore')
const { POST: publishRoute } = await import('@/app/api/admin/publish/route')

const HERO = snapshotHero()
const HOOK = 'https://hooks.test/deploy'

const sql = async <T = Record<string, unknown>>(text: string, params?: unknown[]) =>
  (await pg.db!.query<T>(text, params)).rows
const count = async () => (await sql<{ n: number }>(`select count(*)::int as n from publications`))[0]!.n
const latest = async () =>
  (
    await sql<{ version: number; restored_from: number | null; deploy_hook: string | null; stamped: number }>(
      `select version::int, restored_from::int, deploy_hook, (payload #>> '{locales,en,version}')::int as stamped
         from publications order by version desc limit 1`,
    )
  )[0]!

let owner: string
let heroId: string
let edit = 0
/** Changes the drafts, so the next publish has something to publish. */
const changeDrafts = () =>
  sql(`update block_translations set content = $2 where block_id = $1 and locale = 'en'`, [
    heroId,
    JSON.stringify({ ...HERO, sub: `Edit number ${++edit}.` }),
  ])

const post = (body: string) =>
  publishRoute(
    new Request('https://cms.test/api/admin/publish', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
    }),
  )

beforeAll(async () => {
  pg.db = await migratedPglite()
  const [user] = await sql<{ id: string }>(
    `insert into admin_users (email, password_hash) values ('owner@test', 'x') returning id`,
  )
  owner = user!.id
  requireUser.mockResolvedValue({ user: { id: owner } })
  const [page] = await sql<{ id: string }>(`insert into pages (slug, status) values ('home', 'published') returning id`)
  const [block] = await sql<{ id: string }>(
    `insert into blocks (page_id, type, position, anchor_id) values ($1, 'hero', 1000, 'hero') returning id`,
    [page!.id],
  )
  heroId = block!.id
  await sql(`insert into block_translations (block_id, locale, content, status) values ($1, 'en', '{}', 'ready')`, [
    heroId,
  ])
  await changeDrafts()
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

afterAll(async () => {
  await pg.db?.close()
})

describe('publishing under the lock', () => {
  it('gives two publishes at once one version and one "unchanged"', async () => {
    await changeDrafts()
    const before = await count()

    const outcomes = await Promise.all([publishDrafts({ actorId: owner }), publishDrafts({ actorId: owner })])

    expect(await count()).toBe(before + 1)
    const written = outcomes.filter((outcome) => outcome.ok && !outcome.unchanged)
    const unchanged = outcomes.filter((outcome) => outcome.ok && outcome.unchanged)
    expect(written).toHaveLength(1)
    expect(unchanged).toHaveLength(1)
    expect(unchanged[0]).toMatchObject({ version: (await latest()).version })
  })

  it('says "unchanged" when the drafts match the live version, and writes nothing', async () => {
    await changeDrafts()
    const first = await publishDrafts({ actorId: owner })
    const before = await count()

    const again = await publishDrafts({ actorId: owner })

    expect(first).toMatchObject({ ok: true, unchanged: false })
    expect(again).toMatchObject({ ok: true, unchanged: true, version: (await latest()).version })
    expect(await count()).toBe(before)
  })

  it('publishes only the drafts whose checksum was read, checked once the lock is held', async () => {
    await changeDrafts()
    const read = await buildPublication()
    if (!read.ok) throw new Error('refused')
    await changeDrafts()
    const before = await count()

    const refused = await publishDrafts({ actorId: owner, expect: read.checksum })
    expect(refused).toMatchObject({ ok: false, moved: { checksum: expect.any(String) } })
    expect(await count()).toBe(before)

    const now = !refused.ok && 'moved' in refused ? refused.moved.checksum : ''
    expect(now).not.toBe(read.checksum)
    expect(await publishDrafts({ actorId: owner, expect: now })).toMatchObject({ ok: true, unchanged: false, checksum: now })
  })

  it('stamps the version into the stored snapshot in the same transaction as the insert', async () => {
    await changeDrafts()
    const outcome = await publishDrafts({ actorId: owner })
    const row = await latest()
    expect(outcome).toMatchObject({ ok: true, version: row.version })
    expect(row.stamped).toBe(row.version)
  })

  it('lets a publish and a restore at once write one row between them', async () => {
    await changeDrafts()
    await publishDrafts({ actorId: owner })
    const live = (await latest()).version
    await changeDrafts()
    const before = await count()

    const [published, restored] = await Promise.all([
      publishDrafts({ actorId: owner }),
      restorePublication({ version: live - 1, expectLive: live, actorId: owner }),
    ])

    expect(await count()).toBe(before + 1)
    // Whichever took the lock second saw the other's row: the restore stops as
    // "moved", or the publish stops at the restore it would replace.
    const stopped = [
      !published.ok && 'restoreLive' in published,
      !restored.ok && restored.reason === 'moved',
    ].filter(Boolean)
    expect(stopped).toHaveLength(1)
  })
})

describe('a restore on the site', () => {
  it('stops a publish until it is told to put the drafts live in its place', async () => {
    await changeDrafts()
    await publishDrafts({ actorId: owner })
    await changeDrafts()
    await publishDrafts({ actorId: owner })
    const live = (await latest()).version
    const restored = await restorePublication({ version: live - 1, expectLive: live, actorId: owner })
    expect(restored).toMatchObject({ ok: true, unchanged: false, restoredFrom: live - 1 })
    await changeDrafts()
    const before = await count()

    const asked = await publishDrafts({ actorId: owner })
    expect(asked).toEqual({ ok: false, restoreLive: { version: live + 1, restoredFrom: live - 1 } })
    expect(await count()).toBe(before)

    const route = await post('{}')
    expect(route.status).toBe(409)
    expect((await route.json()).error.code).toBe('restore_live')

    const replaced = await publishDrafts({ actorId: owner, replaceRestore: true })
    expect(replaced).toMatchObject({ ok: true, unchanged: false, version: live + 2 })
    expect((await latest()).restored_from).toBeNull()
  })
})

describe('the deploy hook', () => {
  const publishWithHook = async (hook: string, answer?: () => Promise<Response>) => {
    vi.stubEnv('SITE_DEPLOY_HOOK_URL', hook)
    const fetchMock = vi.fn(answer ?? (async () => new Response(null, { status: 201 })))
    vi.stubGlobal('fetch', fetchMock)
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    await changeDrafts()
    const outcome = await publishDrafts({ actorId: owner })
    return { outcome, fetchMock, row: await latest() }
  }

  it('is not called when none is configured, and History keeps "not_configured"', async () => {
    const { outcome, fetchMock, row } = await publishWithHook('')
    expect(outcome).toMatchObject({ ok: true, rebuild: 'not_configured' })
    expect(fetchMock).not.toHaveBeenCalled()
    expect(row.deploy_hook).toBe('not_configured')
  })

  it('keeps "triggered" when the hook accepts the request', async () => {
    const { outcome, fetchMock, row } = await publishWithHook(HOOK)
    expect(outcome).toMatchObject({ ok: true, rebuild: 'triggered' })
    expect(fetchMock).toHaveBeenCalledWith(HOOK, expect.objectContaining({ method: 'POST' }))
    expect(row.deploy_hook).toBe('triggered')
  })

  it('keeps "failed" when the hook answers with an error', async () => {
    const { outcome, row } = await publishWithHook(HOOK, async () => new Response('nope', { status: 500 }))
    expect(outcome).toMatchObject({ ok: true, rebuild: 'failed' })
    expect(row.deploy_hook).toBe('failed')
  })

  it('keeps "failed" when the hook cannot be reached, and the publish still stands', async () => {
    const { outcome, row } = await publishWithHook(HOOK, async () => {
      throw new TypeError('fetch failed')
    })
    expect(outcome).toMatchObject({ ok: true, unchanged: false, rebuild: 'failed', version: row.version })
    expect(row.deploy_hook).toBe('failed')
  })
})

describe('POST /api/admin/publish', () => {
  it('refuses a body that is not JSON with 400, and publishes nothing', async () => {
    await changeDrafts()
    const before = await count()
    const response = await post('{"note": ')
    expect(response.status).toBe(400)
    expect((await response.json()).error.code).toBe('bad_request')
    expect(await count()).toBe(before)
  })

  it('refuses a body of the wrong shape with 400, naming the field', async () => {
    for (const body of ['{"replaceRestore": "yes"}', '{"note": 42}', '{"version": 3}', '[]']) {
      const response = await post(body)
      expect(response.status, body).toBe(400)
    }
    const response = await post(JSON.stringify({ note: 'x'.repeat(201) }))
    expect((await response.json()).error.fields).toEqual([expect.objectContaining({ path: 'note' })])
  })

  it('takes an empty body as a publish with no note', async () => {
    await changeDrafts()
    const response = await post('')
    expect(response.status).toBe(200)
    expect((await response.json()).data).toMatchObject({ unchanged: false, rebuild: 'not_configured' })
  })
})
