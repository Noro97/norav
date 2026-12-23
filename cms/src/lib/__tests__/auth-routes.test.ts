import type { PGlite } from '@electric-sql/pglite'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { adminRequest, migratedDatabase, read } from '@/test/routes'

/**
 * Signing in and the gate in front of every admin route, through the real
 * code and a real Postgres. Only the cookie jar is faked: Next's lives in a
 * request scope these tests don't have.
 */
const pg = vi.hoisted(() => ({ db: null as PGlite | null }))
const jar = vi.hoisted(() => new Map<string, string>())

vi.mock('@/lib/db', async () => (await import('@/test/pglite-db')).dbOver(() => pg.db!))
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => (jar.has(name) ? { name, value: jar.get(name)! } : undefined),
    set: (name: string, value: string) => void jar.set(name, value),
    delete: (name: string) => void jar.delete(name),
  }),
}))

const { POST: login } = await import('@/app/api/auth/login/route')
const { requireUser } = await import('@/lib/auth')
const { hashPassword } = await import('@/lib/password')
const { MAX_ATTEMPTS_PER_ADDRESS } = await import('@/lib/session')

const sql = async <T = Record<string, unknown>>(text: string, params?: unknown[]) =>
  (await pg.db!.query<T>(text, params)).rows

/** A test account's password, made up for this file. */
const PASSWORD = 'correct horse battery staple'
const EMAIL = 'editor@a1.test'

const signIn = async (password: string, headers: Record<string, string> = {}, email = EMAIL) =>
  read(await login(adminRequest('/api/auth/login', 'POST', { email, password }, headers)))

beforeAll(async () => {
  pg.db = await migratedDatabase()
  await sql(`insert into admin_users (email, password_hash) values ($1, $2)`, [EMAIL, await hashPassword(PASSWORD)])
})

beforeEach(async () => {
  jar.clear()
  await sql(`delete from login_attempts`)
})

afterAll(async () => {
  await pg.db?.close()
})

describe('signing in', () => {
  it('opens a session with the right password, and says nothing about which part was wrong', async () => {
    const wrong = await signIn('not it')
    expect(wrong.status).toBe(401)
    expect(wrong.body.error.message).toBe('Wrong email or password.')
    expect(jar.size).toBe(0)

    const right = await signIn(PASSWORD)
    expect(right.status).toBe(200)
    expect(jar.size).toBe(1)
  })

  it('stops after five wrong passwords from one address, even for the right one', async () => {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      expect((await signIn(`guess ${attempt}`)).status).toBe(401)
    }
    const throttled = await signIn(PASSWORD)
    expect(throttled.status).toBe(429)
    expect(throttled.body.error.code).toBe('too_many_attempts')
    expect(jar.size).toBe(0)

    // Another address is not held back by this one's guesses.
    expect((await signIn(PASSWORD, { 'x-forwarded-for': '203.0.113.9' })).status).toBe(200)
  })

  it('counts the same address in other letter case as the same account', async () => {
    const spellings = [EMAIL, 'Editor@a1.test', 'EDITOR@a1.test', 'editor@A1.test', 'eDiToR@A1.TEST']
    for (const email of spellings) {
      expect((await signIn('guess', {}, email)).status).toBe(401)
    }
    expect((await signIn(PASSWORD, {}, 'editoR@a1.test')).status).toBe(429)
    expect(await sql(`select identifier, failures from login_attempts where identifier like '%@%'`)).toEqual([
      { identifier: EMAIL, failures: 6 },
    ])
  })

  it('clears the count for the account, however its address was typed', async () => {
    await signIn('guess')
    expect((await signIn(PASSWORD, {}, 'Editor@A1.test')).status).toBe(200)
    expect(await sql(`select 1 from login_attempts where identifier = $1`, [EMAIL])).toEqual([])
  })

  it('stops an address that goes through made-up emails, and no other', async () => {
    for (let attempt = 0; attempt < MAX_ATTEMPTS_PER_ADDRESS; attempt += 1) {
      expect((await signIn('guess', {}, `nobody${attempt}@a1.test`)).status).toBe(401)
    }
    expect((await signIn('guess', {}, 'one-more@a1.test')).status).toBe(429)
    expect((await signIn(PASSWORD)).status).toBe(429)
    // Refused before it is written down: the table stops growing with the guesses.
    expect(await sql(`select 1 from login_attempts where identifier = 'one-more@a1.test'`)).toEqual([])

    expect((await signIn(PASSWORD, { 'x-forwarded-for': '203.0.113.9' })).status).toBe(200)
  })

  it('forgets attempts more than a day old', async () => {
    await sql(
      `insert into login_attempts (identifier, ip, failures, window_start)
       values ('old@a1.test', '203.0.113.7', 5, now() - interval '25 hours'),
              ('recent@a1.test', '203.0.113.7', 5, now() - interval '1 hour')`,
    )
    await signIn(PASSWORD)
    expect(await sql(`select identifier from login_attempts where ip = '203.0.113.7'`)).toEqual([{ identifier: 'recent@a1.test' }])
  })

  it('refuses a sign-in posted from another site', async () => {
    const response = await login(
      adminRequest('/api/auth/login', 'POST', { email: EMAIL, password: PASSWORD }, { Origin: 'https://elsewhere.test' }),
    )
    expect(response.status).toBe(403)
    expect(jar.size).toBe(0)
  })
})

describe('the gate in front of admin routes', () => {
  it('lets a signed-in read and same-origin write through, and turns away the rest', async () => {
    const anonymous = await requireUser(adminRequest('/api/admin/pages'))
    expect('response' in anonymous && anonymous.response.status).toBe(401)

    await signIn(PASSWORD)
    const reading = await requireUser(adminRequest('/api/admin/pages'))
    expect('user' in reading && reading.user.email).toBe(EMAIL)

    const writing = await requireUser(adminRequest('/api/admin/pages', 'POST', { slug: 'x' }))
    expect('user' in writing).toBe(true)

    const crossSite = await requireUser(
      adminRequest('/api/admin/pages', 'POST', { slug: 'x' }, { Origin: 'https://elsewhere.test' }),
    )
    expect('response' in crossSite && crossSite.response.status).toBe(403)

    // A read from elsewhere is still a read: cookies don't travel on it cross-site anyway.
    const crossRead = await requireUser(adminRequest('/api/admin/pages', 'GET', undefined, { Origin: 'https://elsewhere.test' }))
    expect('user' in crossRead).toBe(true)
  })
})
