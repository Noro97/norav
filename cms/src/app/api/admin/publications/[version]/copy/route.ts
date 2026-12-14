import { z } from 'zod'
import { clientIp, requireUser } from '@/lib/auth'
import { fail, invalid, notFound, ok } from '@/lib/http'
import { copyIntoDrafts, planCopy, type CopyScope } from '@/lib/publish-copy'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const scopeSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('site') }),
  z.strictObject({ kind: z.literal('page'), slug: z.string().min(1).max(200) }),
  z.strictObject({ kind: z.literal('section'), blockId: z.string().uuid() }),
])

const bodySchema = z.strictObject({ scope: scopeSchema })

/** A version number, or `live` for whichever is live: copying that discards drafts. */
function readVersion(value: string): number | 'live' | null {
  if (value === 'live') return 'live'
  const version = Number(value)
  return Number.isSafeInteger(version) && version > 0 ? version : null
}

const refused = (message: string) => fail(409, { code: 'not_in_version', message })

/**
 * What copying would change in the drafts: `?scope=page&slug=work`,
 * `?scope=section&block=<id>`, or `?scope=site`.
 */
export async function GET(request: Request, context: { params: Promise<{ version: string }> }) {
  const auth = await requireUser(request)
  if ('response' in auth) return auth.response

  const version = readVersion((await context.params).version)
  if (version === null) return notFound('Version')

  const params = new URL(request.url).searchParams
  const scope = scopeSchema.safeParse({
    kind: params.get('scope'),
    ...(params.has('slug') ? { slug: params.get('slug') } : {}),
    ...(params.has('block') ? { blockId: params.get('block') } : {}),
  })
  if (!scope.success) {
    return invalid(scope.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })))
  }

  const plan = await planCopy(version, scope.data as CopyScope)
  if (!plan) return notFound('Version')
  if ('missing' in plan) return refused(plan.missing)
  return ok(plan)
}

/** Writes the version's state into the drafts. The site doesn't change until the next publish. */
export async function POST(request: Request, context: { params: Promise<{ version: string }> }) {
  const auth = await requireUser(request)
  if ('response' in auth) return auth.response

  const version = readVersion((await context.params).version)
  if (version === null) return notFound('Version')

  const parsed = bodySchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return invalid(parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })))
  }

  const copied = await copyIntoDrafts({
    version,
    scope: parsed.data.scope,
    actorId: auth.user.id,
    ip: clientIp(request),
  })
  if (!copied.ok && copied.reason === 'not_found') return notFound('Version')
  if (!copied.ok) return refused(copied.message)
  return ok(copied.report)
}
