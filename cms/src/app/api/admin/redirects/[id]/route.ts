import { z } from 'zod'
import { withTransaction } from '@/lib/db'
import { clientIp, requireUser } from '@/lib/auth'
import { lockRedirects } from '@/lib/address-moves'
import { audit } from '@/lib/audit'
import { conflict, invalid, isUniqueViolation, notFound, ok } from '@/lib/http'
import { followOn, readAddressBook, type Redirect } from '@/lib/redirects'
import { bodyIssues, checkedRedirect, redirectBody } from '@/lib/redirect-input'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

type Params = { params: Promise<{ id: string }> }

const COLUMNS = `id, from_path as "from", to_path as "to", permanent, note, updated_at::text as "updatedAt"`

async function idOf(context: Params): Promise<string | null> {
  const { id } = await context.params
  return z.string().uuid().safeParse(id).success ? id : null
}

/** Changes a redirect, checked as a new one is, against every redirect but its own old self. */
export async function PATCH(request: Request, context: Params) {
  const auth = await requireUser(request)
  if ('response' in auth) return auth.response
  const id = await idOf(context)
  if (!id) return notFound('Redirect')
  const parsed = redirectBody.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return invalid(bodyIssues(parsed.error))

  const outcome = await withTransaction<{ refused: Response } | { saved: Redirect; before: Redirect; followed: number }>(async (tx) => {
    await lockRedirects(tx)
    const before = await tx.queryOne<Redirect>(`select ${COLUMNS} from redirects where id = $1`, [id])
    if (!before) return { refused: notFound('Redirect') }
    const book = await readAddressBook(tx)
    const others = new Map([...book.redirects].filter(([from]) => from !== before.from))
    const checked = checkedRedirect(parsed.data, { ...book, redirects: others })
    if ('refused' in checked) return checked
    const { from, to, permanent, note } = checked.row
    const saved = await tx.queryOne<Redirect>(
      `update redirects set from_path = $2, to_path = $3, permanent = $4, note = $5 where id = $1 returning ${COLUMNS}`,
      [id, from, to, permanent, note],
    )
    if (!saved) return { refused: notFound('Redirect') }
    return { saved, before, followed: await followOn(tx, saved) }
  }).catch((error: unknown) => {
    if (isUniqueViolation(error)) return { refused: conflict('Another redirect starts at that address.') }
    throw error
  })
  if ('refused' in outcome) return outcome.refused

  const brief = ({ from, to, permanent }: Redirect) => ({ from, to, permanent })
  await audit({
    actorId: auth.user.id,
    action: 'redirect.update',
    entityType: 'redirect',
    entityId: id,
    ip: clientIp(request),
    diff: { before: brief(outcome.before), after: brief(outcome.saved), followed: outcome.followed },
  })
  return ok({ redirect: { ...outcome.saved, problem: null }, followed: outcome.followed })
}

/** Removes a redirect. It leaves the site with the next publish. */
export async function DELETE(request: Request, context: Params) {
  const auth = await requireUser(request)
  if ('response' in auth) return auth.response
  const id = await idOf(context)
  if (!id) return notFound('Redirect')
  const gone = await withTransaction((tx) => tx.queryOne<Redirect>(`delete from redirects where id = $1 returning ${COLUMNS}`, [id]))
  if (!gone) return notFound('Redirect')

  await audit({
    actorId: auth.user.id,
    action: 'redirect.delete',
    entityType: 'redirect',
    entityId: id,
    ip: clientIp(request),
    diff: { was: { from: gone.from, to: gone.to, permanent: gone.permanent } },
  })
  return ok({ deleted: id })
}
