import { FIXED_REDIRECTS } from '@norav/content-schema'
import { query, queryOne, withTransaction } from '@/lib/db'
import { clientIp, requireUser } from '@/lib/auth'
import { lockRedirects } from '@/lib/address-moves'
import { audit } from '@/lib/audit'
import { conflict, invalid, isUniqueViolation, ok } from '@/lib/http'
import { followOn, listRedirects, readAddressBook, redirectProblem, type Redirect } from '@/lib/redirects'
import { bodyIssues, checkedRedirect, redirectBody } from '@/lib/redirect-input'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** Every redirect with why it isn't published when it isn't, and vercel.json's, which the screen shows read-only. */
export async function GET(request: Request) {
  const auth = await requireUser(request)
  if ('response' in auth) return auth.response
  const db = { query, queryOne }
  const [redirects, book] = await Promise.all([listRedirects(db), readAddressBook(db)])
  return ok({
    redirects: redirects.map((redirect) => ({ ...redirect, problem: redirectProblem(redirect, book) })),
    fixed: FIXED_REDIRECTS,
  })
}

/** A new redirect, refused unless it checks out against the site as it is. */
export async function POST(request: Request) {
  const auth = await requireUser(request)
  if ('response' in auth) return auth.response
  const parsed = redirectBody.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return invalid(bodyIssues(parsed.error))

  const outcome = await withTransaction<{ refused: Response } | { created: Redirect; followed: number }>(async (tx) => {
    // One at a time, so two redirects can't each pass the chain check against the other.
    await lockRedirects(tx)
    const checked = checkedRedirect(parsed.data, await readAddressBook(tx))
    if ('refused' in checked) return checked
    const { from, to, permanent, note } = checked.row
    const created = await tx.queryOne<Redirect>(
      `insert into redirects (from_path, to_path, permanent, note) values ($1, $2, $3, $4)
       returning id, from_path as "from", to_path as "to", permanent, note, updated_at::text as "updatedAt"`,
      [from, to, permanent, note],
    )
    if (!created) throw new Error('The redirect insert returned no row.')
    return { created, followed: await followOn(tx, created) }
  }).catch((error: unknown) => {
    if (isUniqueViolation(error)) return { refused: conflict('Another redirect starts at that address.') }
    throw error
  })
  if ('refused' in outcome) return outcome.refused

  await audit({
    actorId: auth.user.id,
    action: 'redirect.create',
    entityType: 'redirect',
    entityId: outcome.created.id,
    ip: clientIp(request),
    diff: { from: outcome.created.from, to: outcome.created.to, permanent: outcome.created.permanent, followed: outcome.followed },
  })
  return ok({ redirect: { ...outcome.created, problem: null }, followed: outcome.followed }, { status: 201 })
}
