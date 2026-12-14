import { queryOne } from '@/lib/db'
import { clientIp, requireUser } from '@/lib/auth'
import { audit } from '@/lib/audit'
import { fail, invalid, notFound, ok } from '@/lib/http'
import { findUsage } from '@/lib/content-references'
import { describeFile, mediaPatchSchema } from '@/lib/media-describe'
import { MEDIA_COLUMNS, type MediaRow } from '@/lib/media-query'
import { IN_TRASH, moveToTrash } from '@/lib/media-retention'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** One file, in the library or in the trash, with what uses it: what the drawer opens on from a link. */
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireUser(request)
  if ('response' in auth) return auth.response

  const { id } = await context.params
  if (!UUID.test(id)) return notFound('File')
  const file = await queryOne<MediaRow>(
    `select ${MEDIA_COLUMNS} from media where id = $1 and (deleted_at is null or (${IN_TRASH}))`,
    [id],
  )
  if (!file) return notFound('File')
  const usedBy = (await findUsage([file])).get(file.id) ?? []
  return ok({ ...file, usedBy })
}

/** Describes a file: its name, alt text, caption, source, licence, tags, focal point and poster. */
export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireUser(request)
  if ('response' in auth) return auth.response

  const { id } = await context.params
  if (!UUID.test(id)) return notFound('File')
  const parsed = mediaPatchSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return invalid(parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })))
  }

  const result = await describeFile(id, parsed.data)
  if (!result.ok) {
    return fail(result.status, {
      code: result.code,
      message: result.message,
      ...(result.path ? { fields: [{ path: result.path, message: result.message }] } : {}),
    })
  }

  await audit({
    actorId: auth.user.id,
    action: 'media.describe',
    entityType: 'media',
    entityId: id,
    ip: clientIp(request),
    diff: { fields: Object.keys(parsed.data).filter((field) => field !== 'version') },
  })
  const usedBy = (await findUsage([result.file])).get(id) ?? []
  return ok({ ...result.file, usedBy })
}

/**
 * Moves a file to the trash, where it can be restored until the window closes
 * (lib/media-retention). Its bytes stay until then.
 *
 * A file the content still names is refused: in the trash it would stop the
 * next publish, which can't find it. Nothing used to stop that, and the result
 * was an image that vanished for visitors while the admin looked fine.
 * `?force=1` is the way past it, for a reference you mean to replace.
 */
export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireUser(request)
  if ('response' in auth) return auth.response

  const { id } = await context.params
  if (!UUID.test(id)) return notFound('File')
  const media = await queryOne<{ id: string; url: string }>(
    `select id, url from media where id = $1 and deleted_at is null`,
    [id],
  )
  if (!media) return notFound('File')

  const force = new URL(request.url).searchParams.get('force') === '1'
  const usage = (await findUsage([media])).get(media.id) ?? []
  if (!force) {
    if (usage.length > 0) {
      return fail(409, {
        code: 'in_use',
        message: `Still used by ${usage.join(', ')}. Replace it, or move it to the trash anyway if you mean to.`,
      })
    }
  }

  await moveToTrash([id])
  await audit({
    actorId: auth.user.id,
    action: 'media.trash',
    entityType: 'media',
    entityId: id,
    ip: clientIp(request),
    diff: { force, usedBy: usage },
  })

  return ok({ id, trashed: true })
}
