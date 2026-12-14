import { requireUser, clientIp } from '@/lib/auth'
import { audit } from '@/lib/audit'
import { ok } from '@/lib/http'
import { revokeOtherSessions } from '@/lib/session'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** "Sign out everywhere else": every open session but this one ends. */
export async function DELETE(request: Request) {
  const auth = await requireUser(request)
  if ('response' in auth) return auth.response

  const signedOut = await revokeOtherSessions(auth.user.id, auth.sessionId)
  await audit({ actorId: auth.user.id, action: 'auth.session.revoke-others', ip: clientIp(request), diff: { signedOut } })
  return ok({ signedOut })
}
