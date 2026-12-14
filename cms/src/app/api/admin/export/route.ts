import { requireUser } from '@/lib/auth'
import { exportDrafts, exportFileName, jsonDownload } from '@/lib/drafts-export'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** Every draft, as the working tables hold it, as a JSON file. */
export async function GET(request: Request) {
  const auth = await requireUser(request)
  if ('response' in auth) return auth.response

  const now = new Date()
  return jsonDownload(await exportDrafts(now), exportFileName('drafts', now))
}
