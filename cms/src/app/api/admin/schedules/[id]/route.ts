import { z } from 'zod'
import { audit } from '@/lib/audit'
import { clientIp, requireUser } from '@/lib/auth'
import { fail, invalid, notFound, ok } from '@/lib/http'
import { cancelSchedule, reschedule } from '@/lib/schedules'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const idSchema = z.string().uuid()
const bodySchema = z.strictObject({ runAt: z.iso.datetime({ offset: true }) })
const gone = () => notFound('Scheduled publish still to run')

/** Moves a scheduled publish that hasn't run. */
export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireUser(request)
  if ('response' in auth) return auth.response

  const id = idSchema.safeParse((await context.params).id)
  if (!id.success) return gone()
  const parsed = bodySchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return invalid(parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })))
  }

  const moved = await reschedule(id.data, new Date(parsed.data.runAt))
  if (!moved) return gone()
  if ('refused' in moved) return fail(422, { code: 'invalid', message: moved.refused })
  await audit({
    actorId: auth.user.id,
    action: 'schedule.move',
    entityType: 'schedule',
    entityId: id.data,
    ip: clientIp(request),
    diff: { runAt: moved.runAt },
  })
  return ok(moved)
}

/** Cancels a scheduled publish that hasn't run. Nothing is published. */
export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireUser(request)
  if ('response' in auth) return auth.response

  const id = idSchema.safeParse((await context.params).id)
  if (!id.success || !(await cancelSchedule(id.data))) return gone()
  await audit({ actorId: auth.user.id, action: 'schedule.cancel', entityType: 'schedule', entityId: id.data, ip: clientIp(request) })
  return ok({ cancelled: true })
}
