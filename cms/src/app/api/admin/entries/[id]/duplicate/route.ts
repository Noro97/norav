import { z } from 'zod'
import { withTransaction } from '@/lib/db'
import { clientIp, requireUser } from '@/lib/auth'
import { audit } from '@/lib/audit'
import { conflict, isUniqueViolation, notFound, ok } from '@/lib/http'
import { duplicateEntry } from '@/lib/duplicate'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** Copies a collection row, every translation with it, right below the original. */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireUser(request)
  if ('response' in auth) return auth.response

  const { id } = await context.params
  if (!z.string().uuid().safeParse(id).success) return notFound('Entry')
  let outcome: Awaited<ReturnType<typeof duplicateEntry>>
  try {
    outcome = await withTransaction((tx) => duplicateEntry(tx, id))
  } catch (error) {
    if (isUniqueViolation(error)) return conflict('Another entry took the copy’s address just now. Try again.')
    throw error
  }
  if (outcome.kind === 'missing') return notFound(outcome.what)
  if (outcome.kind === 'refused') return conflict(outcome.message)

  await audit({
    actorId: auth.user.id,
    action: 'entry.duplicate',
    entityType: 'entry',
    entityId: outcome.id,
    ip: clientIp(request),
    diff: { from: id, slug: outcome.slug },
  })
  return ok({ id: outcome.id, slug: outcome.slug }, { status: 201 })
}
