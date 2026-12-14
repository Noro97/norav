import { z } from 'zod'
import { query } from '@/lib/db'
import { clientIp, requireUser } from '@/lib/auth'
import { audit } from '@/lib/audit'
import { fail, invalid, ok } from '@/lib/http'
import { findUsage } from '@/lib/content-references'
import { retagFiles } from '@/lib/media-describe'
import { tagSchema } from '@/lib/media-query'
import { deleteForever, moveToTrash, restoreFromTrash } from '@/lib/media-retention'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const ids = z
  .array(z.uuid())
  .min(1)
  .max(500)
  .transform((list) => [...new Set(list.map((id) => id.toLowerCase()))])

const bodySchema = z.discriminatedUnion('action', [
  z.strictObject({ action: z.literal('tag'), ids, add: z.array(tagSchema).max(20).default([]), remove: z.array(tagSchema).max(20).default([]) }),
  /** `force` moves files the content still names, once the reader has seen where. */
  z.strictObject({ action: z.literal('trash'), ids, force: z.boolean().optional() }),
  z.strictObject({ action: z.literal('restore'), ids }),
  /** `force` deletes files a draft still names, once the reader has seen where. */
  z.strictObject({ action: z.literal('forever'), ids, force: z.boolean().optional() }),
])

/**
 * The files among `ids` the content still names, as a refusal that says where,
 * or null when nothing does. `live` picks library files or trashed ones.
 */
async function stillUsed(fileIds: string[], live: boolean, consequence: string): Promise<Response | null> {
  const files = await query<{ id: string; url: string }>(
    `select id, url from media where id = any($1::uuid[]) and deleted_at is ${live ? '' : 'not '}null`,
    [fileIds],
  )
  const usage = await findUsage(files)
  if (usage.size === 0) return null
  const places = [...new Set([...usage.values()].flat())].sort()
  return fail(409, {
    code: 'in_use',
    message: `${usage.size} of these ${usage.size === 1 ? 'file is' : 'files are'} still used by ${places.join(', ')}. ${consequence}`,
    fields: [...usage.keys()].map((id) => ({ path: id, message: usage.get(id)!.join(', ') })),
  })
}

/**
 * One action on many files: tag or untag them, move them to the trash, restore
 * them, or delete them for good from the trash. A single file is a list of one.
 */
export async function POST(request: Request) {
  const auth = await requireUser(request)
  if ('response' in auth) return auth.response

  const parsed = bodySchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return invalid(parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })))
  }
  const body = parsed.data
  const record = (action: string, diff: Record<string, unknown>) =>
    audit({ actorId: auth.user.id, action, entityType: 'media', entityId: null, ip: clientIp(request), diff })

  switch (body.action) {
    case 'tag': {
      if (body.add.length === 0 && body.remove.length === 0) {
        return invalid([{ path: 'add', message: 'Name a tag to add or remove.' }])
      }
      const changed = await retagFiles(body.ids, body.add, body.remove)
      await record('media.tag', { ids: changed, add: body.add, remove: body.remove })
      const skipped = body.ids.length - changed.length
      return ok({ changed, skipped })
    }
    case 'trash': {
      if (!body.force) {
        const refusal = await stillUsed(body.ids, true, 'In the trash they would stop the next publish.')
        if (refusal) return refusal
      }
      const moved = await moveToTrash(body.ids)
      await record('media.trash', { ids: moved, force: body.force ?? false })
      return ok({ changed: moved, skipped: body.ids.length - moved.length })
    }
    case 'restore': {
      const restored = await restoreFromTrash(body.ids)
      await record('media.restore', { ids: restored })
      return ok({ changed: restored, skipped: body.ids.length - restored.length })
    }
    case 'forever': {
      if (!body.force) {
        const refusal = await stillUsed(
          body.ids,
          false,
          'Deleted for good, those places would name a file that is gone. Restoring keeps them working.',
        )
        if (refusal) return refusal
      }
      const { purged, pending } = await deleteForever(body.ids)
      await record('media.delete', { purged, pending, force: body.force ?? false })
      return ok({ changed: [...purged, ...pending], purged, pending, skipped: body.ids.length - purged.length - pending.length })
    }
  }
}
