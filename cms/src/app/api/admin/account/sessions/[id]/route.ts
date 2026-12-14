import { z } from 'zod'
import { requireUser, clientIp } from '@/lib/auth'
import { audit } from '@/lib/audit'
import { fail, notFound, ok } from '@/lib/http'
import { revokeSession } from '@/lib/session'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** Ends one of your other sessions. This one ends with Sign out. */
export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireUser(request)
  if ('response' in auth) return auth.response

  const id = z.string().uuid().safeParse((await params).id)
  if (!id.success) return notFound('Session')
  if (id.data === auth.sessionId) {
    return fail(409, { code: 'current_session', message: 'That is this browser. Use Sign out to end it.' })
  }

  if (!(await revokeSession(auth.user.id, id.data))) return notFound('Session')
  await audit({ actorId: auth.user.id, action: 'auth.session.revoke', entityType: 'session', entityId: id.data, ip: clientIp(request) })
  return ok({ revoked: id.data })
}
