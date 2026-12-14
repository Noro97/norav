import { z } from 'zod'
import { withTransaction } from '@/lib/db'
import { clientIp, requireUser } from '@/lib/auth'
import { audit } from '@/lib/audit'
import { conflict, isUniqueViolation, notFound, ok } from '@/lib/http'
import { deleteForGood, isTrashKind, purgePage, restoreFromTrash, type TrashKind } from '@/lib/trash'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const ENTITY: Record<TrashKind, { type: string; label: string }> = {
  section: { type: 'block', label: 'Section' },
  row: { type: 'entry', label: 'Entry' },
  post: { type: 'post', label: 'Post' },
  page: { type: 'page', label: 'Page' },
}

type Params = { params: Promise<{ kind: string; id: string }> }

async function target(context: Params): Promise<{ kind: TrashKind; id: string } | null> {
  const { kind, id } = await context.params
  if (!isTrashKind(kind) || !z.string().uuid().safeParse(id).success) return null
  return { kind, id }
}

/** Puts a removed item back where it was. */
export async function POST(request: Request, context: Params) {
  const auth = await requireUser(request)
  if ('response' in auth) return auth.response
  const found = await target(context)
  if (!found) return notFound('Item in the trash')

  let outcome: Awaited<ReturnType<typeof restoreFromTrash>>
  try {
    outcome = await withTransaction((tx) => restoreFromTrash(tx, found.kind, found.id))
  } catch (error) {
    // An anchor or address edited elsewhere in the same instant: the index stops it.
    if (isUniqueViolation(error)) return conflict('Something took its anchor or address just now. Try again.')
    throw error
  }
  if (outcome.kind === 'missing') return notFound(`${ENTITY[found.kind].label} in the trash`)
  if (outcome.kind === 'refused') return conflict(outcome.message)

  await audit({
    actorId: auth.user.id,
    action: `${ENTITY[found.kind].type}.restore`,
    entityType: ENTITY[found.kind].type,
    entityId: found.id,
    ip: clientIp(request),
    diff: outcome.note ? { note: outcome.note } : undefined,
  })
  return ok({ id: found.id, parent: outcome.parent, note: outcome.note ?? null })
}

/** Deletes a removed item for good. Nothing live can be deleted here. */
export async function DELETE(request: Request, context: Params) {
  const auth = await requireUser(request)
  if ('response' in auth) return auth.response
  const found = await target(context)
  if (!found) return notFound('Item in the trash')
  if (found.kind === 'page') return purgeTrashedPage(request, found.id, auth.user.id)

  const kind = found.kind
  const gone = await withTransaction((tx) => deleteForGood(tx, kind, found.id))
  if (!gone) return notFound(`${ENTITY[found.kind].label} in the trash`)

  await audit({
    actorId: auth.user.id,
    action: `${ENTITY[found.kind].type}.purge`,
    entityType: ENTITY[found.kind].type,
    entityId: found.id,
    ip: clientIp(request),
    diff: { was: gone },
  })
  return ok({ id: found.id, deleted: true })
}

/** A page is deleted for good only past the guards a delete always had (`purgePage`). `?unlink=1` takes its menu items too. */
async function purgeTrashedPage(request: Request, id: string, actorId: string) {
  const unlink = new URL(request.url).searchParams.get('unlink') === '1'
  const outcome = await withTransaction((tx) => purgePage(tx, id, unlink))
  if (outcome.kind === 'missing') return notFound('Page in the trash')
  if (outcome.kind === 'refused') return conflict(outcome.message)

  await audit({ actorId, action: 'page.purge', entityType: 'page', entityId: id, ip: clientIp(request), diff: { was: outcome.was } })
  return ok({ id, deleted: true, unlinked: outcome.was.unlinked })
}
