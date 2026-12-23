import type { PGlite } from '@electric-sql/pglite'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { adminRequest, migratedDatabase, params, read } from '@/test/routes'

/**
 * The account screen's routes, and the write limit in front of every admin
 * route, through the real code and a real Postgres. Each "browser" is a
 * cookie jar of its own; `as` picks which one the next request carries.
 */
const pg = vi.hoisted(() => ({ db: null as PGlite | null }))
const jars = vi.hoisted(() => ({ current: 'laptop', all: new Map<string, Map<string, string>>() }))

vi.mock('@/lib/db', async () => (await import('@/test/pglite-db')).dbOver(() => pg.db!))
vi.mock('next/headers', () => ({
  cookies: async () => {
    const jar = jars.all.get(jars.current) ?? new Map<string, string>()
    jars.all.set(jars.current, jar)
    return {
      get: (name: string) => (jar.has(name) ? { name, value: jar.get(name)! } : undefined),
      set: (name: string, value: string) => void jar.set(name, value),
      delete: (name: string | { name: string }) => void jar.delete(typeof name === 'string' ? name : name.name),
    }
  },
}))

const { POST: login } = await import('@/app/api/auth/login/route')
const { POST: logout } = await import('@/app/api/auth/logout/route')
const { GET: account } = await import('@/app/api/admin/account/route')
const { POST: changePassword } = await import('@/app/api/admin/account/password/route')
const { DELETE: revokeOthers } = await import('@/app/api/admin/account/sessions/route')
const { DELETE: revokeOne } = await import('@/app/api/admin/account/sessions/[id]/route')
const { requireUser } = await import('@/lib/auth')
const { hashPassword } = await import('@/lib/password')
const { WRITE_LIMIT } = await import('@/lib/session')
const { createPreviewToken, readPreviewToken } = await import('@/lib/preview')

const sql = async <T = Record<string, unknown>>(text: string, params?: unknown[]) =>
  (await pg.db!.query<T>(text, params)).rows

/** A test account's password, made up for this file. */
const PASSWORD = 'correct horse battery staple'
const EMAIL = 'owner@b4-account.test'
const SAFARI = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'
const CHROME = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'

function as(browser: string) {
  jars.current = browser
}

async function signIn(browser: string, userAgent: string, headers: Record<string, string> = {}) {
  as(browser)
  const response = await login(
    adminRequest('/api/auth/login', 'POST', { email: EMAIL, password: PASSWORD }, { 'user-agent': userAgent, ...headers }),
  )
  expect(response.status).toBe(200)
}

const listed = async () => (await read(await account(adminRequest('/api/admin/account')))).body.data

beforeAll(async () => {
  pg.db = await migratedDatabase()
  await sql(`insert into admin_users (email, password_hash) values ($1, $2)`, [EMAIL, await hashPassword(PASSWORD)])
})

beforeEach(async () => {
  jars.all.clear()
  await sql(`delete from sessions`)
  await sql(`delete from login_attempts`)
  await sql(`update admin_users set password_hash = $1`, [await hashPassword(PASSWORD)])
})

afterAll(async () => {
  await pg.db?.close()
})

describe('the session list', () => {
  it('names each browser, its place from the host’s headers, and which one is this', async () => {
    await signIn('phone', SAFARI, { 'x-forwarded-for': '203.0.113.7', 'x-vercel-ip-city': 'Yerevan', 'x-vercel-ip-country': 'AM' })
    await signIn('laptop', CHROME)

    const data = await listed()
    expect(data.sessions).toHaveLength(2)
    const phone = data.sessions.find((session: { device: string }) => session.device === 'Safari on iPhone')
    expect(phone).toMatchObject({ location: 'Yerevan, AM', ip: '203.0.113.7', current: false })
    const laptop = data.sessions.find((session: { device: string }) => session.device === 'Chrome on macOS')
    expect(laptop.current).toBe(true)
  })
})

describe('ending sessions', () => {
  it('ends one other session, which then opens nothing', async () => {
    await signIn('phone', SAFARI)
    await signIn('laptop', CHROME)
    const phone = (await listed()).sessions.find((session: { current: boolean }) => !session.current)

    const revoked = await revokeOne(adminRequest(`/api/admin/account/sessions/${phone.id}`, 'DELETE'), params({ id: phone.id }))
    expect(revoked.status).toBe(200)

    as('phone')
    const gate = await requireUser(adminRequest('/api/admin/pages'))
    expect('response' in gate && gate.response.status).toBe(401)
    as('laptop')
    expect((await listed()).sessions).toHaveLength(1)
    expect((await sql(`select 1 from audit_log where action = 'auth.session.revoke'`)).length).toBeGreaterThan(0)
  })

  it('won’t end this browser’s session that way, nor a session of someone else’s', async () => {
    await signIn('laptop', CHROME)
    const self = (await listed()).sessions[0]
    const own = await revokeOne(adminRequest(`/api/admin/account/sessions/${self.id}`, 'DELETE'), params({ id: self.id }))
    expect(own.status).toBe(409)

    const [other] = await sql<{ id: string }>(
      `insert into admin_users (email, password_hash) values ('other@b4.test', 'x') returning id`,
    )
    const [theirs] = await sql<{ id: string }>(
      `insert into sessions (user_id, token_hash, expires_at) values ($1, 'their-token', now() + interval '1 day') returning id`,
      [other!.id],
    )
    const response = await revokeOne(adminRequest(`/api/admin/account/sessions/${theirs!.id}`, 'DELETE'), params({ id: theirs!.id }))
    expect(response.status).toBe(404)
    expect((await sql(`select revoked_at from sessions where id = $1`, [theirs!.id]))[0]).toMatchObject({ revoked_at: null })
    await sql(`delete from admin_users where id = $1`, [other!.id])
  })

  it('signs out everywhere else, keeping this browser', async () => {
    await signIn('phone', SAFARI)
    await signIn('tablet', SAFARI)
    await signIn('laptop', CHROME)
    const response = await read(await revokeOthers(adminRequest('/api/admin/account/sessions', 'DELETE')))
    expect(response.body.data.signedOut).toBe(2)
    expect((await listed()).sessions).toHaveLength(1)
  })
})

describe('preview keys', () => {
  const opens = async (key: string) => (await readPreviewToken(key)).valid
  const sessionsNow = () => sql<{ id: string }>(`select id from sessions where revoked_at is null order by created_at`)

  it.each([
    ['signing out', async () => logout(adminRequest('/api/auth/logout', 'POST'))],
    ['ending another session', async () => {
      const [other] = await sessionsNow()
      return revokeOne(adminRequest(`/api/admin/account/sessions/${other!.id}`, 'DELETE'), params({ id: other!.id }))
    }],
    ['signing out everywhere else', async () => revokeOthers(adminRequest('/api/admin/account/sessions', 'DELETE'))],
    ['a new password', async () =>
      changePassword(adminRequest('/api/admin/account/password', 'POST', { currentPassword: PASSWORD, newPassword: 'a whole new password' }))],
  ])('go with %s, and only the person’s own', async (_name, end) => {
    await sql(`insert into admin_users (email, password_hash) values ('colleague@b4-account.test', 'x') on conflict do nothing`)
    const idOf = async (email: string) => (await sql<{ id: string }>(`select id from admin_users where email = $1`, [email]))[0]!.id
    await signIn('phone', SAFARI)
    await signIn('laptop', CHROME)
    const mine = (await createPreviewToken(await idOf(EMAIL))).token
    const theirs = (await createPreviewToken(await idOf('colleague@b4-account.test'))).token
    expect(await opens(mine)).toBe(true)

    expect((await end()).status).toBe(200)

    expect(await opens(mine)).toBe(false)
    expect(await opens(theirs)).toBe(true)
  })
})

describe('changing the password', () => {
  it('needs the current one, and signs out every other session', async () => {
    await signIn('phone', SAFARI)
    await signIn('laptop', CHROME)

    const wrong = await read(
      await changePassword(adminRequest('/api/admin/account/password', 'POST', { currentPassword: 'nope', newPassword: 'a whole new password' })),
    )
    expect(wrong.status).toBe(403)
    expect(wrong.body.error.fields[0].path).toBe('currentPassword')

    const short = await changePassword(adminRequest('/api/admin/account/password', 'POST', { currentPassword: PASSWORD, newPassword: 'short' }))
    expect(short.status).toBe(422)

    // A sign-in that got past the old password and waits for its code.
    await sql(
      `insert into login_challenges (token_hash, user_id, expires_at)
       select 'waiting', id, now() + interval '5 minutes' from admin_users where email = $1`,
      [EMAIL],
    )

    const changed = await read(
      await changePassword(
        adminRequest('/api/admin/account/password', 'POST', { currentPassword: PASSWORD, newPassword: 'a whole new password' }),
      ),
    )
    expect(changed.status).toBe(200)
    expect(changed.body.data.signedOut).toBe(1)
    expect(await sql(`select 1 from login_challenges where token_hash = 'waiting'`)).toHaveLength(0)

    as('phone')
    const gate = await requireUser(adminRequest('/api/admin/pages'))
    expect('response' in gate && gate.response.status).toBe(401)
    as('laptop')
    expect('user' in (await requireUser(adminRequest('/api/admin/pages')))).toBe(true)

    jars.all.clear()
    as('fresh')
    const old = await login(adminRequest('/api/auth/login', 'POST', { email: EMAIL, password: PASSWORD }))
    expect(old.status).toBe(401)
  })

  it('stops guessing the current password after five wrong tries', async () => {
    await signIn('laptop', CHROME)
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const response = await changePassword(
        adminRequest('/api/admin/account/password', 'POST', { currentPassword: `guess ${attempt}`, newPassword: 'a whole new password' }),
      )
      expect(response.status).toBe(403)
    }
    const throttled = await changePassword(
      adminRequest('/api/admin/account/password', 'POST', { currentPassword: PASSWORD, newPassword: 'a whole new password' }),
    )
    expect(throttled.status).toBe(429)
  })
})

describe('the write limit', () => {
  it('stops a session that writes too much in ten minutes, reads still pass, and the window reopens', async () => {
    await signIn('laptop', CHROME)
    const write = () => requireUser(adminRequest('/api/admin/pages', 'POST', { slug: 'x' }))

    expect('user' in (await write())).toBe(true)
    // As if the session had already written up to the limit in this window.
    await sql(`update sessions set writes = $1`, [WRITE_LIMIT])

    const refused = await write()
    expect('response' in refused).toBe(true)
    if ('response' in refused) {
      expect(refused.response.status).toBe(429)
      expect((await refused.response.json()).error.code).toBe('too_many_writes')
      expect(Number(refused.response.headers.get('Retry-After'))).toBeGreaterThan(0)
    }
    expect('user' in (await requireUser(adminRequest('/api/admin/pages')))).toBe(true)

    // Another session of the same person has its own count.
    await signIn('phone', SAFARI)
    expect('user' in (await write())).toBe(true)

    as('laptop')
    await sql(`update sessions set write_window_start = now() - interval '11 minutes' where user_agent = $1`, [CHROME])
    expect('user' in (await write())).toBe(true)
    expect((await sql<{ writes: number }>(`select writes from sessions where user_agent = $1`, [CHROME]))[0]!.writes).toBe(1)
  })
})
