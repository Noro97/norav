import { query, queryOne } from '@/lib/db'
import { requireUser } from '@/lib/auth'
import { ok } from '@/lib/http'
import { listTrash } from '@/lib/trash'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** Removed sections, rows and posts, the latest first. */
export async function GET(request: Request) {
  const auth = await requireUser(request)
  if ('response' in auth) return auth.response
  return ok({ items: await listTrash({ query, queryOne }) })
}
