import { query, queryOne } from '@/lib/db'
import { requireUser } from '@/lib/auth'
import { ok } from '@/lib/http'
import { searchContent } from '@/lib/content-search'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** Sections, rows, posts and files whose text holds `q`, in both languages, the best matches first. */
export async function GET(request: Request) {
  const auth = await requireUser(request)
  if ('response' in auth) return auth.response
  const q = new URL(request.url).searchParams.get('q') ?? ''
  return ok({ hits: await searchContent({ query, queryOne }, q) })
}
