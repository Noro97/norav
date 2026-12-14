import { requireUser } from '@/lib/auth'
import { notFound } from '@/lib/http'
import { exportFileName, jsonDownload } from '@/lib/drafts-export'
import { parseVersion, readPublication } from '@/lib/publication-read'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** One version as a JSON file: exactly what the site received, with its checksum. */
export async function GET(request: Request, context: { params: Promise<{ version: string }> }) {
  const auth = await requireUser(request)
  if ('response' in auth) return auth.response

  const version = parseVersion((await context.params).version)
  const publication = version === null || version === 'drafts' ? null : await readPublication(version)
  if (!publication) return notFound('Version')

  return jsonDownload(publication, exportFileName(`v${publication.version}`, new Date(publication.publishedAt!)))
}
