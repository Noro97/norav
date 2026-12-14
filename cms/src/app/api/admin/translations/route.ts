import { requireUser } from '@/lib/auth'
import { ok } from '@/lib/http'
import { needsWork, translationMatrix } from '@/lib/translation-matrix'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * The Translations screen's matrix, with what English changed in each stale
 * cell. `?count` answers only how many cells need work, for the menu.
 */
export async function GET(request: Request) {
  const auth = await requireUser(request)
  if ('response' in auth) return auth.response

  const countOnly = new URL(request.url).searchParams.has('count')
  const matrix = await translationMatrix({ withChanges: !countOnly })
  if (countOnly) return ok({ needsWork: needsWork(matrix) })
  return ok({ ...matrix, needsWork: needsWork(matrix) })
}
