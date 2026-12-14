import { randomUUID } from 'node:crypto'
import { query } from '@/lib/db'
import { clientIp, requireUser } from '@/lib/auth'
import { audit } from '@/lib/audit'
import { fail, invalid, ok } from '@/lib/http'
import { getStorage } from '@/lib/storage'
import { addFile, inspectFile } from '@/lib/media-library'
import { KIND_SQL, MEDIA_KINDS, mediaCountSql, mediaListSql, parseMediaList, type MediaListQuery, type MediaRow } from '@/lib/media-query'
import { IN_TRASH, TRASH_DAYS, unusedFiles } from '@/lib/media-retention'
import { MIME_EXTENSIONS, uploadProblem } from '@/lib/media-types'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * One page of the library, the unused files or the trash: searched over names,
 * alt text, captions, sources and tags, filtered by kind and tag, sorted, and
 * paged on the server, so the list has no cap.
 *
 * Each file carries what uses it. Carried on the list rather than fetched per
 * file: the whole reason to show it is the moment before a delete, and a count
 * that arrives after the click is too late to be worth anything.
 */
export async function GET(request: Request) {
  const auth = await requireUser(request)
  if ('response' in auth) return auth.response

  const parsed = parseMediaList(new URL(request.url).searchParams)
  if (!parsed.success) {
    return invalid(parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })))
  }
  const list = parsed.data

  const unused = await unusedFiles()
  const { sql, params } = mediaListSql(list, unused.ids)
  const rows = await query<MediaRow & { total: number }>(sql, params)
  // The count rides on every row of a page. A page past the last one, as after
  // deleting the files that filled it, has none, and still has to say how many there are.
  const total = rows[0]?.total ?? (list.page > 1 ? await countAll(list, unused.ids) : 0)

  const kinds = await query<{ kind: string; count: number }>(
    `select case ${MEDIA_KINDS.map((kind) => `when ${KIND_SQL[kind]} then '${kind}'`).join(' ')} end as kind,
            count(*)::int as count
       from media where deleted_at is null group by 1`,
  )
  const tags = await query<{ tag: string; count: number }>(
    `select tag, count(*)::int as count from media, unnest(tags) as tag
      where deleted_at is null group by tag order by tag`,
  )
  const trash = await query<{ count: number }>(`select count(*)::int as count from media where ${IN_TRASH}`)
  const library = kinds.reduce((sum, row) => sum + row.count, 0)

  return ok({
    // The answer carries the count once, not on every row.
    media: rows.map((row) => ({ ...row, total: undefined, usedBy: unused.usage.get(row.id) ?? [] })),
    total,
    page: list.page,
    pageSize: list.size,
    counts: {
      library,
      ...Object.fromEntries(MEDIA_KINDS.map((kind) => [kind, kinds.find((row) => row.kind === kind)?.count ?? 0])),
      unused: unused.ids.length,
      trash: trash[0]?.count ?? 0,
    },
    tags,
    trashDays: TRASH_DAYS,
    storage: getStorage().kind,
  })
}

async function countAll(list: MediaListQuery, unusedIds: readonly string[]): Promise<number> {
  const { sql, params } = mediaCountSql(list, unusedIds)
  return (await query<{ total: number }>(sql, params))[0]?.total ?? 0
}

/**
 * Takes a file through this function: everything on the embedded setup, and on
 * Vercel whatever fits. Larger files and video go through `media/direct`.
 */
export async function POST(request: Request) {
  const auth = await requireUser(request)
  if ('response' in auth) return auth.response

  const form = await request.formData().catch(() => null)
  const file = form?.get('file')
  if (!(file instanceof File)) {
    return invalid([{ path: 'file', message: 'Attach a file.' }])
  }

  const problem = uploadProblem(file.type, file.size)
  if (problem) return fail(problem.status, { code: problem.code, message: problem.message })

  const bytes = Buffer.from(await file.arrayBuffer())
  const { width, height, problem: unsafe } = await inspectFile(file.type, bytes)
  if (unsafe) return fail(422, { code: 'unsafe_svg', message: unsafe })

  const stored = await getStorage().put(`${randomUUID()}${MIME_EXTENSIONS[file.type]}`, bytes, file.type)
  const id = await addFile(
    { key: stored.key, url: stored.url, mime: file.type, width, height, bytes: bytes.byteLength },
    file.name,
  )

  await audit({
    actorId: auth.user.id,
    action: 'media.upload',
    entityType: 'media',
    entityId: id ?? null,
    ip: clientIp(request),
    diff: { mime: file.type, bytes: bytes.byteLength },
  })

  return ok({ id, url: stored.url, mime: file.type, width, height }, { status: 201 })
}
