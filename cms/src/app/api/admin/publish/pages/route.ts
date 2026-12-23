import { z } from 'zod'
import { clientIp, requireUser } from '@/lib/auth'
import { conflict, fail, invalid, ok } from '@/lib/http'
import { planPages, publishPages } from '@/lib/publish-pages'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const MAX_PAGES = 50
const slugsSchema = z.array(z.string().min(1).max(200)).min(1).max(MAX_PAGES)

const bodySchema = z.strictObject({
  pages: slugsSchema,
  note: z.string().max(200).optional(),
  /** The live version the dialog showed: a publish since then is asked about again. */
  live: z.number().int().positive(),
})

const noLive = () =>
  conflict('Nothing is live yet, so there is nothing to publish a page on top of. Publish the whole site first.')

/**
 * What publishing these pages would do: `?page=work&page=about`. The live
 * site with only these pages' drafts in it, checked as a full publish is, and
 * what the drafts change elsewhere that stays unpublished.
 */
export async function GET(request: Request) {
  const auth = await requireUser(request)
  if ('response' in auth) return auth.response

  const pages = slugsSchema.safeParse(new URL(request.url).searchParams.getAll('page'))
  if (!pages.success) return fail(422, { code: 'invalid', message: 'Name between 1 and 50 pages with ?page=.' })

  const plan = await planPages({ pages: pages.data })
  return plan ? ok(plan) : noLive()
}

export async function POST(request: Request) {
  const auth = await requireUser(request)
  if ('response' in auth) return auth.response

  const parsed = bodySchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return invalid(parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })))
  }

  const published = await publishPages({
    selection: { pages: parsed.data.pages },
    note: parsed.data.note,
    actorId: auth.user.id,
    ip: clientIp(request),
    expectLive: parsed.data.live,
  })
  if (!published.ok && published.reason === 'no_live') return noLive()
  if (!published.ok && published.reason === 'moved') {
    return conflict(`Version ${published.live} was published since you opened this. Look at the changes again.`)
  }
  if (!published.ok && published.reason === 'restore_live') {
    return conflict(`The site shows a restore of version ${published.restoreLive.restoredFrom}, and this publish was set not to replace it.`)
  }
  if (!published.ok) {
    return fail(422, {
      code: 'publish_blocked',
      message: 'Some content would break the site. Fix it and publish again.',
      fields: published.problems.map((p) => ({ path: `${p.page}/${p.block}/${p.locale}/${p.path}`, message: p.message })),
    })
  }
  return ok(published)
}
