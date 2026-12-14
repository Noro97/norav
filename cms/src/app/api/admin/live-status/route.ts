import { requireUser } from '@/lib/auth'
import { ok } from '@/lib/http'
import { liveStatus } from '@/lib/live-status'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** Whether the live site has caught up with the latest publish. See `lib/live-status.ts`. */
export async function GET(request: Request) {
  const auth = await requireUser(request)
  if ('response' in auth) return auth.response
  return ok(await liveStatus())
}
