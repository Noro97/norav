import { requireUser } from '@/lib/auth'
import { ok } from '@/lib/http'
import { MIN_PASSWORD_LENGTH } from '@/lib/account'
import { listSessions } from '@/lib/session'
import { twoFactorStatus } from '@/lib/two-factor'
import { describeDevice } from '@/lib/user-agent'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** The account screen in one read: who, two-factor sign-in, and every open session. */
export async function GET(request: Request) {
  const auth = await requireUser(request)
  if ('response' in auth) return auth.response

  const [twoFactor, sessions] = await Promise.all([twoFactorStatus(auth.user.id), listSessions(auth.user.id)])
  return ok({
    email: auth.user.email,
    minPasswordLength: MIN_PASSWORD_LENGTH,
    twoFactor,
    sessions: sessions.map((session) => ({
      ...session,
      device: describeDevice(session.userAgent),
      current: session.id === auth.sessionId,
    })),
  })
}
