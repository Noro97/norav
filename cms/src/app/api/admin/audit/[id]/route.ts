import { requireUser } from '@/lib/auth'
import { notFound, ok } from '@/lib/http'
import { readAuditRow } from '@/lib/audit-log'
import { auditChanges } from '@/lib/audit-changes'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** One audit row with what changed, from the revisions its save kept. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireUser(request)
  if ('response' in auth) return auth.response

  const { id } = await params
  if (!/^\d{1,18}$/.test(id)) return notFound('Audit entry')
  const entry = await readAuditRow(id)
  if (!entry) return notFound('Audit entry')
  return ok({ entry, changes: await auditChanges(id) })
}
