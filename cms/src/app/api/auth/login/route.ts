import { z } from 'zod'
import { queryOne } from '@/lib/db'
import { verifyPassword } from '@/lib/password'
import { clearFailedLogins, createSession, reserveAttempt } from '@/lib/session'
import { openChallenge } from '@/lib/login-challenge'
import { clientIp } from '@/lib/auth'
import { audit } from '@/lib/audit'
import { coarseLocation } from '@/lib/user-agent'
import { fail, invalid, isSameOrigin, ok, forbidden } from '@/lib/http'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const bodySchema = z.object({
  // One account, one spelling: the attempts are counted by it, and the account is found whatever the case.
  email: z.string().email().max(320).toLowerCase(),
  password: z.string().min(1).max(1024),
})

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return forbidden()

  const parsed = bodySchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return invalid(parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })))
  }

  const { email, password } = parsed.data
  const ip = clientIp(request)

  if (!(await reserveAttempt(email, ip))) {
    return fail(429, {
      code: 'too_many_attempts',
      message: 'Too many attempts. Try again in 15 minutes.',
    })
  }

  const user = await queryOne<{ id: string; password_hash: string; is_active: boolean; two_factor: boolean }>(
    `select id, password_hash, is_active, totp_enabled_at is not null as two_factor
       from admin_users where lower(email) = lower($1)`,
    [email],
  )

  // Same response and roughly the same cost whether or not the account exists,
  // so the endpoint does not enumerate users.
  const valid = user?.is_active
    ? await verifyPassword(password, user.password_hash)
    : await verifyPassword(password, 'scrypt$32768$8$1$AAAA$AAAA')

  if (!user || !valid) {
    await audit({ action: 'auth.login.failed', ip, diff: { email, stage: 'password' } })
    return fail(401, { code: 'invalid_credentials', message: 'Wrong email or password.' })
  }

  await clearFailedLogins(email, ip)
  const meta = { ip, userAgent: request.headers.get('user-agent'), location: coarseLocation(request.headers) }

  // The password was right; the session waits for a code.
  if (user.two_factor) {
    await openChallenge(user.id, meta)
    return ok({ twoFactor: true })
  }

  const sessionId = await createSession(user.id, meta)
  await queryOne(`update admin_users set last_login_at = now() where id = $1`, [user.id])
  await audit({ actorId: user.id, action: 'auth.login', entityType: 'session', entityId: sessionId, ip, diff: { method: 'password' } })

  return ok({ id: user.id })
}
