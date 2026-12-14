import type { PGlite } from '@electric-sql/pglite'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { adminRequest, migratedDatabase, read } from '@/test/routes'

/**
 * Two-factor sign-in through the real routes and a real Postgres: enrolment
 * on the account screen, then the password and code steps of signing in.
 * Only the cookie jar is faked, and it keeps each cookie's options so their
 * flags can be read.
 */
const pg = vi.hoisted(() => ({ db: null as PGlite | null }))
const jar = vi.hoisted(() => new Map<string, { value: string; options: Record<string, unknown> }>())

vi.mock('@/lib/db', async () => (await import('@/test/pglite-db')).dbOver(() => pg.db!))
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => (jar.has(name) ? { name, value: jar.get(name)!.value } : undefined),
    set: (name: string, value: string, options: Record<string, unknown> = {}) => void jar.set(name, { value, options }),
    delete: (name: string | { name: string }) => void jar.delete(typeof name === 'string' ? name : name.name),
  }),
}))

const { POST: login } = await import('@/app/api/auth/login/route')
const { POST: loginCode } = await import('@/app/api/auth/login/code/route')
const { POST: twoFactor } = await import('@/app/api/admin/account/two-factor/route')
const { GET: account } = await import('@/app/api/admin/account/route')
const { hashPassword } = await import('@/lib/password')
const { base32Decode, totp } = await import('@/lib/totp')

const sql = async <T = Record<string, unknown>>(text: string, params?: unknown[]) =>
  (await pg.db!.query<T>(text, params)).rows

/** A test account's password, made up for this file. */
const PASSWORD = 'correct horse battery staple'
const EMAIL = 'owner@b4.test'
const SESSION = 'norav_cms_session'
const CHALLENGE = 'norav_cms_challenge'

const call = async (handler: (request: Request) => Promise<Response>, path: string, body: unknown, headers?: Record<string, string>) =>
  read(await handler(adminRequest(path, 'POST', body, headers)))
const signIn = (password = PASSWORD) => call(login, '/api/auth/login', { email: EMAIL, password })
const enterCode = (body: Record<string, string>) => call(loginCode, '/api/auth/login/code', body)
const setup = (body: Record<string, unknown>) => call(twoFactor, '/api/admin/account/two-factor', body)

/** Enrols through the routes, as the owner would, and returns the secret and the recovery codes. */
async function enrol(): Promise<{ key: Buffer; codes: string[] }> {
  const begun = await setup({ action: 'begin', password: PASSWORD })
  expect(begun.status).toBe(200)
  const key = base32Decode(begun.body.data.secret)
  // A code from a step after any the tests use, so it isn't refused as a replay.
  const confirmed = await setup({ action: 'confirm', code: totp(key, Date.now()) })
  expect(confirmed.status).toBe(200)
  return { key, codes: confirmed.body.data.recoveryCodes }
}

/** Waits out the current time step, so the next code is new. */
const nextStep = () => sql(`update admin_users set totp_last_step = totp_last_step - 1`)

beforeAll(async () => {
  pg.db = await migratedDatabase()
  await sql(`insert into admin_users (email, password_hash) values ($1, $2)`, [EMAIL, await hashPassword(PASSWORD)])
})

beforeEach(async () => {
  jar.clear()
  await sql(`delete from login_attempts`)
  await sql(`delete from login_challenges`)
  await sql(`update admin_users set totp_secret = null, totp_enabled_at = null, totp_last_step = null`)
  await sql(`delete from recovery_codes`)
})

afterAll(async () => {
  await pg.db?.close()
})

describe('the session cookie', () => {
  it('is HttpOnly, Strict, for the whole admin, and lasts 30 days', async () => {
    const before = Date.now()
    expect((await signIn()).status).toBe(200)
    const { options } = jar.get(SESSION)!
    expect(options).toMatchObject({ httpOnly: true, sameSite: 'strict', path: '/' })
    // Secure follows NODE_ENV, which is 'test' here; production sets it.
    expect(options.secure).toBe(false)
    const days = ((options.expires as Date).getTime() - before) / 86_400_000
    expect(days).toBeGreaterThan(29.99)
    expect(days).toBeLessThan(30.01)
  })
})

describe('enrolling', () => {
  it('asks for the password, then one right code, and gives ten recovery codes once', async () => {
    expect((await signIn()).status).toBe(200)

    const wrong = await setup({ action: 'begin', password: 'not it' })
    expect(wrong.status).toBe(403)
    expect(wrong.body.error.fields[0].path).toBe('password')

    const begun = await setup({ action: 'begin', password: PASSWORD })
    expect(begun.body.data.secret).toMatch(/^[A-Z2-7]{32}$/)
    expect(begun.body.data.uri).toContain(`secret=${begun.body.data.secret}`)

    // Stored encrypted, and not on until a code matches.
    const [stored] = await sql<{ totp_secret: string; totp_enabled_at: string | null }>(
      `select totp_secret, totp_enabled_at from admin_users`,
    )
    expect(stored!.totp_secret).toMatch(/^v1:/)
    expect(stored!.totp_secret).not.toContain(begun.body.data.secret)
    expect(stored!.totp_enabled_at).toBeNull()

    expect((await setup({ action: 'confirm', code: '000000' })).status).toBe(422)

    const key = base32Decode(begun.body.data.secret)
    const confirmed = await setup({ action: 'confirm', code: totp(key, Date.now()) })
    expect(confirmed.status).toBe(200)
    expect(confirmed.body.data.recoveryCodes).toHaveLength(10)

    const status = await read(await account(adminRequest('/api/admin/account')))
    expect(status.body.data.twoFactor).toMatchObject({ enabled: true, recoveryCodesLeft: 10 })
    const [kept] = await sql<{ code_hash: string }>(`select code_hash from recovery_codes limit 1`)
    expect(confirmed.body.data.recoveryCodes.join()).not.toContain(kept!.code_hash)
    expect((await sql(`select 1 from audit_log where action = 'auth.2fa.enable'`)).length).toBe(1)
  })
})

describe('signing in with two-factor on', () => {
  it('opens no session at the password, and opens one with a right code', async () => {
    await signIn()
    const { key } = await enrol()
    jar.clear()
    await nextStep()

    const first = await signIn()
    expect(first.status).toBe(200)
    expect(first.body.data.twoFactor).toBe(true)
    expect(jar.has(SESSION)).toBe(false)
    expect(jar.get(CHALLENGE)!.options).toMatchObject({ httpOnly: true, sameSite: 'strict', path: '/api/auth' })

    const wrong = await enterCode({ code: '000000' })
    expect(wrong.status).toBe(401)
    expect(wrong.body.error.code).toBe('wrong_code')
    expect(jar.has(SESSION)).toBe(false)

    const right = await enterCode({ code: totp(key, Date.now()) })
    expect(right.status).toBe(200)
    expect(jar.has(SESSION)).toBe(true)
    expect(jar.has(CHALLENGE)).toBe(false)
    expect((await sql(`select 1 from audit_log where action = 'auth.login' and diff->>'method' = 'totp'`)).length).toBe(1)
  })

  it('takes a code once: the same code again is refused', async () => {
    await signIn()
    const { key } = await enrol()
    await nextStep()
    jar.clear()

    const code = totp(key, Date.now())
    await signIn()
    expect((await enterCode({ code })).status).toBe(200)

    jar.clear()
    await signIn()
    expect((await enterCode({ code })).status).toBe(401)
    expect(jar.has(SESSION)).toBe(false)
  })

  it('needs the password step first: a code alone signs no one in', async () => {
    await signIn()
    const { key } = await enrol()
    jar.clear()
    const response = await enterCode({ code: totp(key, Date.now()) })
    expect(response.status).toBe(401)
    expect(response.body.error.code).toBe('challenge_expired')
    expect(jar.has(SESSION)).toBe(false)
  })

  it('lets each recovery code in once, and counts what is left', async () => {
    await signIn()
    const { codes } = await enrol()
    jar.clear()

    await signIn()
    const used = await enterCode({ recoveryCode: codes[0]!.toUpperCase() })
    expect(used.status).toBe(200)
    expect(used.body.data.recoveryCodesLeft).toBe(9)

    jar.clear()
    await signIn()
    expect((await enterCode({ recoveryCode: codes[0]! })).status).toBe(401)
    expect((await enterCode({ recoveryCode: codes[1]! })).status).toBe(200)
  })

  it('throttles codes as passwords are: five wrong ones stop the account for 15 minutes', async () => {
    await signIn()
    const { key } = await enrol()
    await nextStep()
    jar.clear()

    // Each challenge allows five tries; signing in again gets a new one, but the account's count goes on.
    await signIn()
    for (let attempt = 0; attempt < 4; attempt += 1) expect((await enterCode({ code: '000000' })).status).toBe(401)
    const spent = await enterCode({ code: '000000' })
    expect(spent.body.error.code).toBe('challenge_expired')

    await signIn()
    const throttled = await enterCode({ code: totp(key, Date.now()) })
    expect(throttled.status).toBe(429)
    expect(jar.has(SESSION)).toBe(false)
  })

  it('counts each guess before checking it, so a parallel burst gets five tries, not fifty', async () => {
    await signIn()
    await enrol()
    jar.clear()

    await signIn()
    const answers = await Promise.all(Array.from({ length: 50 }, () => enterCode({ code: '000000' })))
    const checked = answers.filter((answer) => ['wrong_code', 'challenge_expired'].includes(answer.body.error.code))
    expect(answers.filter((answer) => answer.body.error.code === 'wrong_code')).toHaveLength(4)
    expect(checked.length).toBe(50)
    const [attempts] = await sql<{ failures: number }>(`select failures from login_attempts where identifier like 'code:%'`)
    expect(attempts!.failures).toBe(5)
    expect(jar.has(SESSION)).toBe(false)
  })

  it('lets a challenge run out after five minutes', async () => {
    await signIn()
    const { key } = await enrol()
    await nextStep()
    jar.clear()

    await signIn()
    await sql(`update login_challenges set expires_at = now() - interval '1 second'`)
    const late = await enterCode({ code: totp(key, Date.now()) })
    expect(late.status).toBe(401)
    expect(late.body.error.code).toBe('challenge_expired')
  })
})

describe('turning it off', () => {
  it('takes the password and a code, and then signing in is the password alone', async () => {
    await signIn()
    const { key, codes } = await enrol()
    await nextStep()

    expect((await setup({ action: 'disable', password: PASSWORD, code: '000000' })).status).toBe(422)
    expect((await setup({ action: 'disable', password: 'not it', code: totp(key, Date.now()) })).status).toBe(403)
    expect((await setup({ action: 'disable', password: PASSWORD, recoveryCode: codes[0] })).status).toBe(200)

    expect((await sql(`select 1 from recovery_codes`)).length).toBe(0)
    jar.clear()
    const plain = await signIn()
    expect(plain.body.data.twoFactor).toBeUndefined()
    expect(jar.has(SESSION)).toBe(true)
  })

  it('replaces the recovery codes for the password and a code, and the old ones stop working', async () => {
    await signIn()
    const { key, codes } = await enrol()
    await nextStep()

    // The password alone, from a stolen session, mints no way past two-factor.
    expect((await setup({ action: 'recovery-codes', password: PASSWORD })).status).toBe(422)
    const fresh = await setup({ action: 'recovery-codes', password: PASSWORD, code: totp(key, Date.now()) })
    expect(fresh.status).toBe(200)
    expect(fresh.body.data.recoveryCodes).toHaveLength(10)
    expect(fresh.body.data.recoveryCodes).not.toContain(codes[0])

    jar.clear()
    await signIn()
    expect((await enterCode({ recoveryCode: codes[0]! })).status).toBe(401)
    expect((await enterCode({ recoveryCode: fresh.body.data.recoveryCodes[0] })).status).toBe(200)
  })
})
