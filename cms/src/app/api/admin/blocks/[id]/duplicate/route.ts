import { z } from 'zod'
import { withTransaction } from '@/lib/db'
import { clientIp, requireUser } from '@/lib/auth'
import { audit } from '@/lib/audit'
import { conflict, invalid, notFound, ok } from '@/lib/http'
import { duplicateBlock } from '@/lib/duplicate'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const bodySchema = z.object({
  /** The page the copy goes to. Unset or the section's own page: right below the original. */
  pageSlug: z.string().min(1).optional(),
})

/** Copies a section, every translation with it. */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireUser(request)
  if ('response' in auth) return auth.response

  const { id } = await context.params
  if (!z.string().uuid().safeParse(id).success) return notFound('Section')
  const parsed = bodySchema.safeParse(await request.json().catch(() => ({})))
  if (!parsed.success) {
    return invalid(parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })))
  }

  const outcome = await withTransaction((tx) => duplicateBlock(tx, id, parsed.data.pageSlug))
  if (outcome.kind === 'missing') return notFound(outcome.what)
  if (outcome.kind === 'refused') return conflict(outcome.message)

  await audit({
    actorId: auth.user.id,
    action: 'block.duplicate',
    entityType: 'block',
    entityId: outcome.id,
    ip: clientIp(request),
    diff: { from: id, pageSlug: outcome.pageSlug },
  })
  return ok({ id: outcome.id, pageSlug: outcome.pageSlug }, { status: 201 })
}
