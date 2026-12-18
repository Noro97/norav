import type { PGlite } from '@electric-sql/pglite'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { migratedPglite } from '@/test/pglite-db'
import { BUILD_MINUTES, liveState, type LatestPublication } from '../live-status'

/**
 * The live site against the latest publish: the state from what is known, and
 * the route, on PGlite, with the site's `fetch` faked.
 */
const pg = vi.hoisted(() => ({ db: null as PGlite | null }))
const requireUser = vi.hoisted(() => vi.fn())

vi.mock('@/lib/db', async () => (await import('@/test/pglite-db')).dbOver(() => pg.db!))
vi.mock('@/lib/auth', () => ({ requireUser, clientIp: () => '127.0.0.1' }))

const { GET } = await import('@/app/api/admin/live-status/route')

const NOW = new Date('2026-12-14T12:00:00Z')
const minutesAgo = (minutes: number) => new Date(NOW.getTime() - minutes * 60_000).toISOString()
const SITE = 'https://site.test'

const latest = (overrides: Partial<LatestPublication> = {}): LatestPublication => ({
  version: 48,
  checksum: 'new',
  publishedAt: minutesAgo(3),
  deployHook: 'triggered',
  ...overrides,
})
const baked = (version: number | null, checksum: string | null) => ({ ok: true as const, value: { version, checksum } })
const state = (input: Partial<Parameters<typeof liveState>[0]>) =>
  liveState({ latest: latest(), site: baked(47, 'old'), siteUrl: SITE, now: NOW, hookConfigured: true, ...input })

describe('liveState', () => {
  it('says "live" when the site bakes the latest checksum, whatever version it calls it', () => {
    expect(state({ site: baked(12, 'new') })).toEqual({ state: 'live', site: SITE, version: 48 })
  })

  it(`says the site is building for ${BUILD_MINUTES} minutes after the hook fired`, () => {
    expect(state({})).toEqual({ state: 'building', site: SITE, version: 48, siteVersion: 47, minutes: 3 })
    expect(state({ latest: latest({ publishedAt: minutesAgo(BUILD_MINUTES - 1) }) }).state).toBe('building')
  })

  it('says to check the deploy once the build has taken too long', () => {
    expect(state({ latest: latest({ publishedAt: minutesAgo(15) }) })).toEqual({
      state: 'behind',
      site: SITE,
      version: 48,
      siteVersion: 47,
      minutes: 15,
      hook: 'triggered',
    })
  })

  it('says to check the deploy at once when the hook failed', () => {
    expect(state({ latest: latest({ deployHook: 'failed' }) })).toMatchObject({ state: 'behind', hook: 'failed', minutes: 3 })
  })

  it('says the deploy hook is not configured, from the publication or from the environment', () => {
    expect(state({ latest: latest({ deployHook: 'not_configured' }) })).toMatchObject({ state: 'no_hook', siteVersion: 47 })
    expect(state({ latest: latest({ deployHook: null }), hookConfigured: false })).toMatchObject({ state: 'no_hook' })
  })

  it('goes by the time alone for a publication from before the hook result was kept', () => {
    expect(state({ latest: latest({ deployHook: null }) })).toMatchObject({ state: 'building' })
    expect(state({ latest: latest({ deployHook: null, publishedAt: minutesAgo(30) }) })).toMatchObject({
      state: 'behind',
      hook: null,
    })
  })

  it('says why when the site could not be read, and says nothing is published before the first publish', () => {
    expect(state({ site: { ok: false, reason: 'The site could not be reached.' } })).toEqual({
      state: 'unknown',
      site: SITE,
      version: 48,
      reason: 'The site could not be reached.',
    })
    expect(state({ latest: null })).toEqual({ state: 'unpublished', site: SITE })
  })
})

describe('GET /api/admin/live-status', () => {
  const sql = async <T = Record<string, unknown>>(text: string, params?: unknown[]) =>
    (await pg.db!.query<T>(text, params)).rows
  const read = async () => {
    const response = await GET(new Request('https://cms.test/api/admin/live-status'))
    return { status: response.status, body: await response.json() }
  }
  const siteAnswers = (answer: () => Promise<Response>) => {
    const fetchMock = vi.fn(answer)
    vi.stubGlobal('fetch', fetchMock)
    return fetchMock
  }

  beforeAll(async () => {
    pg.db = await migratedPglite()
    requireUser.mockResolvedValue({ user: { id: 'owner' } })
  })

  beforeEach(() => {
    vi.stubEnv('SITE_ORIGIN', `${SITE},http://localhost:5173`)
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  afterAll(async () => {
    await pg.db?.close()
  })

  it('refuses anyone who is not signed in', async () => {
    const refused = new Response(null, { status: 401 })
    requireUser.mockResolvedValueOnce({ response: refused })
    expect(await GET(new Request('https://cms.test/api/admin/live-status'))).toBe(refused)
  })

  it('says nothing is published, without asking the site, before the first publish', async () => {
    const fetchMock = siteAnswers(async () => Response.json({}))
    expect((await read()).body.data).toEqual({ state: 'unpublished', site: SITE })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("reads the canonical site's content-version.json, and says live when it names the latest checksum", async () => {
    await sql(
      `insert into publications (payload, locales, checksum, deploy_hook) values ('{}', array['en','ru'], 'abc', 'triggered')`,
    )
    const fetchMock = siteAnswers(async () => Response.json({ version: 1, checksum: 'abc', publishedAt: null }))
    const { status, body } = await read()
    expect(status).toBe(200)
    expect(body.data).toEqual({ state: 'live', site: SITE, version: 1 })
    expect(fetchMock).toHaveBeenCalledWith(`${SITE}/content-version.json`, expect.objectContaining({ cache: 'no-store' }))
  })

  it('says the site is building right after a publish the hook announced', async () => {
    await sql(
      `insert into publications (payload, locales, checksum, deploy_hook) values ('{}', array['en','ru'], 'def', 'triggered')`,
    )
    siteAnswers(async () => Response.json({ version: 1, checksum: 'abc', publishedAt: null }))
    expect((await read()).body.data).toMatchObject({ state: 'building', version: 2, siteVersion: 1 })
  })

  it('says the version is unknown when the site answers 404, the wrong shape, or nothing', async () => {
    siteAnswers(async () => new Response('Not found', { status: 404 }))
    expect((await read()).body.data).toMatchObject({ state: 'unknown', reason: '/content-version.json answered 404.' })

    siteAnswers(async () => Response.json({ version: 'v1' }))
    expect((await read()).body.data).toMatchObject({ state: 'unknown', reason: expect.stringMatching(/shape/) })

    siteAnswers(async () => {
      throw new TypeError('fetch failed')
    })
    expect((await read()).body.data).toMatchObject({ state: 'unknown', reason: 'The site could not be reached.' })
  })

  it('takes version 10 as newer than version 9', async () => {
    await sql(
      `insert into publications (version, payload, locales, checksum, deploy_hook) overriding system value
       values (9, '{}', array['en','ru'], 'nine', 'triggered'), (10, '{}', array['en','ru'], 'ten', 'triggered')`,
    )
    siteAnswers(async () => Response.json({ version: 10, checksum: 'ten', publishedAt: null }))
    expect((await read()).body.data).toEqual({ state: 'live', site: SITE, version: 10 })
  })
})
