import { z } from 'zod'
import { queryOne } from '@/lib/db'
import { ACCOUNT_WIDE, clearFailedLogins, codeThrottleKey, createSession, reserveAttempt } from '@/lib/session'
import { closeChallenge, failChallenge, takeChallengeAttempt } from '@/lib/login-challenge'
import { verifySecondFactor } from '@/lib/two-factor'
import { clientIp } from '@/lib/auth'
import { audit } from '@/lib/audit'
import { fail, invalid, isSameOrigin, ok, forbidden } from '@/lib/http'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const bodySchema = z.union([
  z.strictObject({ code: z.string().trim().min(1).max(12) }),
  z.strictObject({ recoveryCode: z.string().trim().min(1).max(40) }),
])

/** The second step of signing in: a code from the app, or a recovery code. */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return forbidden()

  const parsed = bodySchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return invalid([{ path: 'code', message: 'Type the six-digit code, or a recovery code.' }])
  }

  // Both limits count this attempt before the code is checked.
  const challenge = await takeChallengeAttempt()
  if (!challenge) {
    return fail(401, {
      code: 'challenge_expired',
      message: 'The code step timed out. Sign in with your password again.',
    })
  }

  const ip = clientIp(request)
  const throttleKey = codeThrottleKey(challenge.userId)
  if (!(await reserveAttempt(throttleKey, ACCOUNT_WIDE))) {
    return fail(429, { code: 'too_many_attempts', message: 'Too many wrong codes. Try again in 15 minutes.' })
  }

  const method = 'recoveryCode' in parsed.data ? 'recovery' : 'totp'
  const result = await verifySecondFactor(challenge.userId, parsed.data)

  if (!result.ok) {
    const spent = await failChallenge(challenge)
    await audit({ actorId: challenge.userId, action: 'auth.login.failed', ip, diff: { stage: 'code', method } })
    if (result.reason === 'no_key') {
      return fail(503, {
        code: 'no_key',
        message: 'The server can’t read codes from the app right now. Use a recovery code.',
      })
    }
    return spent
      ? fail(401, { code: 'challenge_expired', message: 'Too many wrong codes. Sign in with your password again.' })
      : fail(401, { code: 'wrong_code', message: method === 'recovery' ? 'That recovery code doesn’t work.' : 'Wrong or expired code.' })
  }

  await clearFailedLogins(throttleKey, ACCOUNT_WIDE)
  await closeChallenge(challenge.tokenHash)
  const sessionId = await createSession(challenge.userId, {
    ip,
    userAgent: request.headers.get('user-agent') ?? challenge.userAgent,
    location: challenge.location,
  })
  await queryOne(`update admin_users set last_login_at = now() where id = $1`, [challenge.userId])
  await audit({ actorId: challenge.userId, action: 'auth.login', entityType: 'session', entityId: sessionId, ip, diff: { method } })
  if (result.method === 'recovery') {
    await audit({ actorId: challenge.userId, action: 'auth.recovery.used', ip, diff: { remaining: result.remaining } })
  }

  return ok({ id: challenge.userId, recoveryCodesLeft: result.method === 'recovery' ? result.remaining : undefined })
}
