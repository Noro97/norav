import { requireUser } from '@/lib/auth'
import { notFound, ok } from '@/lib/http'
import { parseVersion, readPublication } from '@/lib/publication-read'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** One version as the site received it, in both languages, to read without changing anything. */
export async function GET(request: Request, context: { params: Promise<{ version: string }> }) {
  const auth = await requireUser(request)
  if ('response' in auth) return auth.response

  const version = parseVersion((await context.params).version)
  const publication = version === null || version === 'drafts' ? null : await readPublication(version)
  if (!publication) return notFound('Version')

  return ok({
    version: publication.version,
    publishedAt: publication.publishedAt,
    note: publication.note,
    restoredFrom: publication.restoredFrom,
    scope: publication.scope,
    locales: publication.payload.locales,
  })
}
