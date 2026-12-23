import { z } from 'zod'
import { clientIp, requireUser } from '@/lib/auth'
import { conflict, fail, ok } from '@/lib/http'
import { publishDrafts } from '@/lib/publish-run'
import { planPublish } from '@/lib/publish-plan'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const bodySchema = z.strictObject({
  note: z.string().max(200).optional(),
  /** Asked and answered: the drafts go live in place of the restore the site shows. */
  replaceRestore: z.boolean().optional(),
})

/** An empty body is an empty request; anything else must be JSON. */
async function readBody(request: Request): Promise<{ ok: true; value: unknown } | { ok: false }> {
  const text = await request.text().catch(() => '')
  if (text.trim() === '') return { ok: true, value: {} }
  try {
    return { ok: true, value: JSON.parse(text) }
  } catch {
    return { ok: false }
  }
}

/** What a publish would change now, for the dialog that asks before it runs. */
export async function GET(request: Request) {
  const auth = await requireUser(request)
  if ('response' in auth) return auth.response
  return ok(await planPublish())
}

export async function POST(request: Request) {
  const auth = await requireUser(request)
  if ('response' in auth) return auth.response

  const body = await readBody(request)
  if (!body.ok) return fail(400, { code: 'bad_request', message: 'The request body is not valid JSON.' })
  const parsed = bodySchema.safeParse(body.value)
  if (!parsed.success) {
    return fail(400, {
      code: 'bad_request',
      message: 'The request body is not a publish request.',
      fields: parsed.error.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message })),
    })
  }
  const { note, replaceRestore } = parsed.data

  const published = await publishDrafts({
    note,
    replaceRestore,
    actorId: auth.user.id,
    ip: clientIp(request),
  })
  if (!published.ok && 'restoreLive' in published) {
    const { restoredFrom } = published.restoreLive
    return fail(409, {
      code: 'restore_live',
      message:
        `The site shows a restore of version ${restoredFrom}. ` +
        'Your drafts were not restored, so publishing puts them live in its place.',
    })
  }
  if (!published.ok && 'moved' in published) return conflict('The drafts changed after you looked. Look again, then publish.')
  if (!published.ok) {
    // A publish that would render a broken page is refused, with the exact
    // block and field that needs attention.
    return fail(422, {
      code: 'publish_blocked',
      message: 'Some content would break the site. Fix it and publish again.',
      fields: published.problems.map((p) => ({
        path: `${p.page}/${p.block}/${p.locale}/${p.path}`,
        message: p.message,
      })),
    })
  }

  const { version, checksum, unchanged } = published
  if (published.unchanged) return ok({ version, checksum, unchanged })
  const { publishedAt, purged, rebuild } = published
  return ok({ version, checksum, publishedAt, unchanged, purged, rebuild })
}
