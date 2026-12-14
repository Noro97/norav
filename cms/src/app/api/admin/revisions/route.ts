import { LOCALES, type Locale } from '@norav/content-schema'
import { z } from 'zod'
import { requireUser } from '@/lib/auth'
import { invalid, ok } from '@/lib/http'
import { listRevisions } from '@/lib/revisions'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const targetSchema = z
  .strictObject({
    type: z.enum(['block', 'entry', 'page', 'settings', 'post']),
    id: z.string().uuid().optional(),
    key: z.string().min(1).max(100).optional(),
    locale: z.enum(LOCALES as unknown as [Locale, ...Locale[]]).optional(),
  })
  .refine((target) => target.id !== undefined || target.key !== undefined, { message: 'Name an id or a key.' })

/**
 * One thing's earlier states, newest first: `?type=page&id=<id>&key=page`,
 * `?type=settings&key=profile&locale=ru`. Nothing here writes: the drawer
 * loads a revision into the form, and the ordinary save keeps what it replaces.
 */
export async function GET(request: Request) {
  const auth = await requireUser(request)
  if ('response' in auth) return auth.response

  const target = targetSchema.safeParse(Object.fromEntries(new URL(request.url).searchParams))
  if (!target.success) {
    return invalid(target.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })))
  }
  return ok({ revisions: await listRevisions(target.data) })
}
