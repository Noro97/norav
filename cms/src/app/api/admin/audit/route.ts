import { z } from 'zod'
import { requireUser } from '@/lib/auth'
import { invalid, ok } from '@/lib/http'
import { AUDIT_KINDS } from '@/lib/audit-kinds'
import { listAudit } from '@/lib/audit-log'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const querySchema = z.strictObject({
  kind: z.enum(AUDIT_KINDS).optional(),
  from: z.iso.datetime({ offset: true }).optional(),
  to: z.iso.datetime({ offset: true }).optional(),
  type: z.string().regex(/^[a-z]+$/).max(20).optional(),
  id: z.string().uuid().optional(),
  key: z.string().regex(/^[a-z0-9_-]+$/i).max(100).optional(),
  before: z.string().regex(/^\d{1,18}$/).optional(),
})

/**
 * The audit log, newest first, a page at a time:
 * `?kind=media&from=…&to=…&type=block&id=…&before=<id>`.
 */
export async function GET(request: Request) {
  const auth = await requireUser(request)
  if ('response' in auth) return auth.response

  const parsed = querySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams))
  if (!parsed.success) {
    return invalid(parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })))
  }
  const { type, id, key, ...rest } = parsed.data
  return ok(await listAudit({ ...rest, item: type ? { type, id, key } : undefined }))
}
