import { z } from 'zod'
import { audit } from '@/lib/audit'
import { clientIp, requireUser } from '@/lib/auth'
import { conflict, fail, invalid, ok } from '@/lib/http'
import { createSchedule, listSchedules, schedulingState } from '@/lib/schedules'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const bodySchema = z.strictObject({
  runAt: z.iso.datetime({ offset: true }),
  /** Page ids, or null for the whole site. */
  pages: z.array(z.string().uuid()).min(1).max(50).nullable(),
  note: z.string().max(200).optional(),
})

/** Whether scheduling works here, what is set to run, and what ran lately. */
export async function GET(request: Request) {
  const auth = await requireUser(request)
  if ('response' in auth) return auth.response
  return ok({ ...schedulingState(), ...(await listSchedules()) })
}

export async function POST(request: Request) {
  const auth = await requireUser(request)
  if ('response' in auth) return auth.response

  const state = schedulingState()
  if (!state.enabled) return conflict(state.off!)

  const parsed = bodySchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return invalid(parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })))
  }

  const created = await createSchedule({
    runAt: new Date(parsed.data.runAt),
    pageIds: parsed.data.pages,
    note: parsed.data.note,
    createdBy: auth.user.id,
  })
  if ('refused' in created) return fail(422, { code: 'invalid', message: created.refused })
  await audit({
    actorId: auth.user.id,
    action: 'schedule.create',
    entityType: 'schedule',
    entityId: created.id,
    ip: clientIp(request),
    diff: { runAt: created.runAt, pages: created.pages?.map((page) => page.slug) ?? null },
  })
  return ok(created, { status: 201 })
}
