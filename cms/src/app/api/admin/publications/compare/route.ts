import { requireUser } from '@/lib/auth'
import { fail, notFound, ok } from '@/lib/http'
import { comparePublications } from '@/lib/publish-compare'
import { parseVersion, readPublication } from '@/lib/publication-read'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * Two versions field by field: `?from=11&to=14`. Either can be `drafts`, what
 * a publish would build now. Grouped by page and section, with the text
 * before and after.
 */
export async function GET(request: Request) {
  const auth = await requireUser(request)
  if ('response' in auth) return auth.response

  const params = new URL(request.url).searchParams
  const from = parseVersion(params.get('from'))
  const to = parseVersion(params.get('to'))
  if (from === null || to === null) {
    return fail(422, { code: 'invalid', message: 'from and to must each be a version number or drafts.' })
  }

  const [before, after] = await Promise.all([readPublication(from), readPublication(to)])
  if (!before || !after) return notFound('Version')

  return ok({
    from: { version: before.version, publishedAt: before.publishedAt, note: before.note },
    to: { version: after.version, publishedAt: after.publishedAt, note: after.note },
    same: before.checksum === after.checksum,
    groups: comparePublications(before.payload, after.payload),
  })
}
