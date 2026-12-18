import { requireUser } from '@/lib/auth'
import { readDashboard } from '@/lib/dashboard'
import { ok } from '@/lib/http'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** Everything the admin's first screen shows, in one request. */
export async function GET(request: Request) {
  const auth = await requireUser(request)
  if ('response' in auth) return auth.response
  return ok(await readDashboard())
}
