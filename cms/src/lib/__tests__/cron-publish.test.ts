import type { PGlite } from '@electric-sql/pglite'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { migratedPglite } from '@/test/pglite-db'

/**
 * The cron route, called as the scheduled workflow calls it, on every
 * migration's content. The clock is faked: only `Date`, so the database
 * still runs.
 */
const pg = vi.hoisted(() => ({ db: null as PGlite | null }))

vi.mock('@/lib/db', async () => (await import('@/test/pglite-db')).dbOver(() => pg.db!))

const { POST: cron } = await import('@/app/api/cron/publish/route')
const { publishDrafts } = await import('../publish-run')
const { restorePublication } = await import('../publish-restore')
const { createSchedule } = await import('../schedules')

const SECRET = 'a-test-secret-for-the-cron-of-forty-chars'
const sql = async <T = Record<string, unknown>>(text: string, params?: unknown[]) =>
  (await pg.db!.query<T>(text, params)).rows
const call = async (authorization?: string) => {
  const response = await cron(
    new Request('https://cms.test/api/cron/publish', {
      method: 'POST',
      headers: authorization === undefined ? {} : { authorization },
    }),
  )
  return { status: response.status, body: await response.json() }
}
const latest = async () =>
  (await sql<{ version: string; scope: unknown; note: string | null }>(
    `select version::text, scope, note from publications order by version desc limit 1`,
  ))[0]!
const schedule = async (id: string) =>
  (await sql<{ status: string; version: string | null; result: { message: string } | null }>(
    `select status, version::text, result from publish_schedules where id = $1`,
    [id],
  ))[0]!

let owner: string
let banner: string

beforeAll(async () => {
  pg.db = await migratedPglite()
  owner = (await sql<{ id: string }>(`insert into admin_users (email, password_hash) values ('owner@test', 'x') returning id`))[0]!.id
  banner = (
    await sql<{ id: string }>(
      `select b.id from blocks b join pages p on p.id = b.page_id
        where p.slug = 'about' and b.type = 'cta_banner' and b.deleted_at is null limit 1`,
    )
  )[0]!.id
  const published = await publishDrafts({ actorId: owner, note: 'v1' })
  if (!published.ok) throw new Error(JSON.stringify(published))
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
})

afterAll(async () => {
  await pg.db?.close()
})

describe('POST /api/cron/publish', () => {
  it('is off, and says so, until CRON_SECRET is set', async () => {
    vi.stubEnv('CRON_SECRET', '')
    expect(await call(`Bearer ${SECRET}`)).toMatchObject({ status: 503, body: { error: { code: 'cron_off' } } })
    // A short secret is guessable: it keeps scheduling off rather than letting it in.
    vi.stubEnv('CRON_SECRET', 'short')
    expect(await call('Bearer short')).toMatchObject({ status: 503, body: { error: { code: 'cron_off' } } })
  })

  it('refuses a missing or wrong secret', async () => {
    vi.stubEnv('CRON_SECRET', SECRET)
    expect((await call()).status).toBe(401)
    expect((await call(SECRET)).status).toBe(401)
    expect((await call(`Bearer ${SECRET}x`)).status).toBe(401)
    expect((await call('Bearer ')).status).toBe(401)
  })

  it('runs a scheduled publish once its time has come, and only then', async () => {
    vi.stubEnv('CRON_SECRET', SECRET)
    const runAt = new Date(Date.now() + 2 * 60 * 60 * 1000)
    const created = await createSchedule({ runAt, pageIds: null, note: 'Monday morning', createdBy: owner })
    if ('refused' in created) throw new Error(created.refused)
    await sql(`update block_translations set content = jsonb_set(content, '{title}', '"Set for Monday"') where block_id = $1 and locale = 'en'`, [banner])
    const before = await latest()

    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(runAt.getTime() - 60 * 1000))
    expect(await call(`Bearer ${SECRET}`)).toMatchObject({ status: 200, body: { data: { ran: [], posts: null } } })
    expect(await schedule(created.id)).toMatchObject({ status: 'pending', version: null })
    expect((await latest()).version).toBe(before.version)

    vi.setSystemTime(new Date(runAt.getTime() + 60 * 1000))
    const { status, body } = await call(`Bearer ${SECRET}`)
    expect(status).toBe(200)
    const published = await latest()
    expect(Number(published.version)).toBe(Number(before.version) + 1)
    expect(published).toMatchObject({ note: 'Monday morning', scope: null })
    expect(body.data.ran).toEqual([
      { id: created.id, status: 'done', version: Number(published.version), message: `Published as version ${published.version}.` },
    ])
    expect(await schedule(created.id)).toMatchObject({ status: 'done', version: published.version })

    // Once: the next call finds nothing to run.
    vi.setSystemTime(new Date(runAt.getTime() + 16 * 60 * 1000))
    expect((await call(`Bearer ${SECRET}`)).body.data.ran).toEqual([])
  })

  it('keeps why a scheduled publish failed, and publishes nothing', async () => {
    vi.stubEnv('CRON_SECRET', SECRET)
    const runAt = new Date(Date.now() + 60 * 60 * 1000)
    const created = await createSchedule({ runAt, pageIds: null, createdBy: owner })
    if ('refused' in created) throw new Error(created.refused)
    await sql(`update block_translations set content = jsonb_set(content, '{title}', '""') where block_id = $1 and locale = 'en'`, [banner])
    const before = await latest()

    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(runAt.getTime() + 60 * 1000))
    const { body } = await call(`Bearer ${SECRET}`)
    expect(body.data.ran).toEqual([expect.objectContaining({ id: created.id, status: 'failed' })])
    expect(await schedule(created.id)).toMatchObject({
      status: 'failed',
      result: { message: 'Some content would break the site, so nothing was published.' },
    })
    expect((await latest()).version).toBe(before.version)
    await sql(`update block_translations set content = jsonb_set(content, '{title}', '"Fixed"') where block_id = $1 and locale = 'en'`, [banner])
  })

  describe('set for some pages', () => {
    const titled = (title: string) =>
      sql(`update block_translations set content = jsonb_set(content, '{title}', to_jsonb($2::text)) where block_id = $1 and locale = 'en'`, [banner, title])
    const pageId = async (slug: string) => (await sql<{ id: string }>(`select id from pages where slug = $1`, [slug]))[0]!.id
    const livePages = async () =>
      (await sql<{ slug: string }>(
        `select p->>'slug' as slug from jsonb_array_elements(
           (select payload->'locales'->'en'->'pages' from publications order by version desc limit 1)) p`,
      )).map((row) => row.slug)
    /** Sets the pages an hour ahead, lets `meanwhile` happen, and calls the cron after it. */
    async function runLater(slugs: string[], meanwhile: () => Promise<unknown>) {
      vi.stubEnv('CRON_SECRET', SECRET)
      const runAt = new Date(Date.now() + 60 * 60 * 1000)
      const created = await createSchedule({ runAt, pageIds: await Promise.all(slugs.map(pageId)), createdBy: owner })
      if ('refused' in created) throw new Error(created.refused)
      await meanwhile()
      const before = await latest()
      vi.useFakeTimers({ toFake: ['Date'] })
      vi.setSystemTime(new Date(runAt.getTime() + 60 * 1000))
      await call(`Bearer ${SECRET}`)
      return { before, after: await latest(), run: await schedule(created.id) }
    }
    afterEach(() => sql(`update pages set deleted_at = null where slug in ('about', 'contact')`))

    it('leaves a page that is in the Trash by then on the site, and says why nothing went out', async () => {
      const { before, after, run } = await runLater(['about'], () => sql(`update pages set deleted_at = now() where slug = 'about'`))
      expect(run).toMatchObject({ status: 'failed', result: { message: 'The pages it was set for are in the Trash or deleted.' } })
      expect(after.version).toBe(before.version)
      expect(await livePages()).toContain('about')
    })

    it('publishes the rest when one of them is in the Trash, and says it was left out', async () => {
      const { after, run } = await runLater(['about', 'contact'], async () => {
        await titled('Beside a trashed page')
        await sql(`update pages set deleted_at = now() where slug = 'contact'`)
      })
      expect(run).toMatchObject({ status: 'done', version: after.version })
      expect(run.result?.message).toBe(`Published as version ${after.version}. Left out 1 page that is in the Trash or deleted.`)
      expect(after.scope).toEqual({ pages: ['about'], posts: [] })
      expect(await livePages()).toContain('contact')
    })

    it('refuses to be set for a page in the Trash', async () => {
      await sql(`update pages set deleted_at = now() where slug = 'about'`)
      const refused = await createSchedule({ runAt: new Date(Date.now() + 60 * 60 * 1000), pageIds: [await pageId('about')], createdBy: owner })
      expect(refused).toEqual({ refused: 'Choose pages that exist.' })
    })

    it('stops at a restore, as one of the whole site does', async () => {
      const taken = Number((await latest()).version)
      const { before, after, run } = await runLater(['about'], async () => {
        await titled('Before the restore')
        await publishDrafts({ actorId: owner })
        const restored = await restorePublication({ version: taken, expectLive: taken + 1, actorId: owner })
        if (!restored.ok) throw new Error(JSON.stringify(restored))
        await titled('Set for later, over the restore')
      })
      expect(run.status).toBe('failed')
      expect(run.result?.message).toContain(`a restore of version ${taken}`)
      expect(after.version).toBe(before.version)
      await publishDrafts({ actorId: owner, replaceRestore: true })
    })
  })

  it('publishes a post on its own once its date has come', async () => {
    vi.stubEnv('CRON_SECRET', SECRET)
    // The embedded database reads the same faked clock: start after every
    // publish the tests before this one recorded.
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(Date.now() + 3 * 60 * 60 * 1000))
    const full = await publishDrafts({ actorId: owner })
    if (!full.ok) throw new Error(JSON.stringify(full))
    await sql(`update block_translations set content = jsonb_set(content, '{title}', '"Not part of the post"') where block_id = $1 and locale = 'en'`, [banner])
    const [post] = await sql<{ id: string }>(
      `insert into posts (slug, status, published_at) values ('due-today', 'published', now() + interval '10 minutes') returning id`,
    )
    await sql(
      `insert into post_translations (post_id, locale, title, excerpt, body_html) values ($1, 'en', 'Due today', 'Out on its date.', '<p>Out on its date.</p>')`,
      [post!.id],
    )

    expect((await call(`Bearer ${SECRET}`)).body.data.posts).toBeNull()

    vi.setSystemTime(new Date(Date.now() + 11 * 60 * 1000))
    const { body } = await call(`Bearer ${SECRET}`)
    expect(body.data.posts).toMatchObject({ status: 'done', slugs: 1 })
    const published = await latest()
    expect(published.scope).toEqual({ pages: [], posts: ['due-today'] })
    const [payload] = await sql<{ banner: string }>(
      `select (select b->'content'->>'title'
                 from jsonb_array_elements(payload->'locales'->'en'->'pages') p,
                      jsonb_array_elements(p->'blocks') b
                where b->>'id' = $1) as banner
         from publications order by version desc limit 1`,
      [banner],
    )
    expect(payload!.banner).not.toBe('Not part of the post')

    expect((await call(`Bearer ${SECRET}`)).body.data.posts).toBeNull()
  })

  it('says why a post with no text did not go out, and publishes the others that are due', async () => {
    vi.stubEnv('CRON_SECRET', SECRET)
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(Date.now() + 6 * 60 * 60 * 1000))
    const full = await publishDrafts({ actorId: owner })
    if (!full.ok) throw new Error(JSON.stringify(full))
    for (const [slug, body] of [['no-text', ''], ['with-text', '<p>Written.</p>']]) {
      const [post] = await sql<{ id: string }>(
        `insert into posts (slug, status, published_at) values ($1, 'published', now() + interval '10 minutes') returning id`,
        [slug],
      )
      await sql(`insert into post_translations (post_id, locale, title, excerpt, body_html) values ($1, 'en', 'A title', 'A line.', $2)`, [
        post!.id,
        body,
      ])
    }

    vi.setSystemTime(new Date(Date.now() + 11 * 60 * 1000))
    const { body } = await call(`Bearer ${SECRET}`)

    expect(body.data.posts).toMatchObject({ status: 'failed', slugs: 2 })
    expect(body.data.posts.message).toContain('(posts)/no-text/en/body: A published post needs a title and a body.')
    const published = await latest()
    expect(published.scope).toEqual({ pages: [], posts: ['with-text'] })
    expect(String(body.data.posts.version)).toBe(published.version)
  })
})
