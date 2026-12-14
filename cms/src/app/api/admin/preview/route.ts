import { clientIp, requireUser } from '@/lib/auth'
import { audit } from '@/lib/audit'
import { fail, ok } from '@/lib/http'
import { previewSiteOrigin } from '@/lib/site-origin'
import { createPreviewToken, renewPreviewToken, revokePreviewToken } from '@/lib/preview'
import { collectionPage, panelScope } from '@/lib/preview-scope'
import { describeEnvironment } from '@/lib/environment'
import { previewPath } from '@/lib/pages'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

interface PreviewAsk {
  page?: unknown
  /** The collection a row is in: the panel opens the page that lists it. */
  collection?: unknown
  /** A key for the preview beside the editor: scoped to the page, renewed while it is open. */
  panel?: unknown
}

/** Mints a key for looking at the draft, and the address to look at it with. */
export async function POST(request: Request) {
  const auth = await requireUser(request)
  if ('response' in auth) return auth.response

  const body = (await request.json().catch(() => null)) as PreviewAsk | null
  const panel = body?.panel === true
  const place = !panel ? null : typeof body?.collection === 'string' ? await collectionPage(body.collection) : { slug: panelScope(body?.page), block: null }
  const scope = place?.slug ?? null
  const { token, expiresAt } = await createPreviewToken(auth.user.id, scope)

  await audit({
    actorId: auth.user.id,
    action: 'preview.create',
    entityType: 'preview',
    entityId: null,
    ip: clientIp(request),
    ...(scope ? { diff: { scope } } : {}),
  })

  // The site must be the one that talks to *this* CMS: only this instance can
  // validate the token. A local CMS handing out a norav.dev link would send you
  // to a site that asks production about a token production has never seen, and
  // quietly shows the published copy instead.
  // Which page to open. The reader is looking at one page in the editor, and a
  // preview that always lands on the home page makes them navigate to the thing
  // they were already editing — or, if it is not linked from anywhere yet,
  // guess its address.
  const path = previewPath(scope ?? body?.page)
  const site = previewSiteOrigin(process.env.SITE_ORIGIN, describeEnvironment().target === 'production')
  return ok({
    // In the fragment: a fragment never reaches a server, so the key stays out
    // of access logs and out of the Referer header of every link on the page.
    url: `${site}${path}/#preview=${token}`,
    expiresAt: expiresAt.toISOString(),
    // The panel frames the page in either language, and renews the key by itself.
    // For a collection, `focus` is the section listing its rows: the preview scrolls there.
    ...(panel ? { token, site, path, scope, focus: place?.block ?? null } : {}),
  })
}

function tokenOf(body: unknown): string | null {
  const token = (body as { token?: unknown } | null)?.token
  return typeof token === 'string' && token.length > 0 && token.length <= 128 ? token : null
}

/** The panel is still open: ten more minutes for its key. */
export async function PATCH(request: Request) {
  const auth = await requireUser(request)
  if ('response' in auth) return auth.response
  const token = tokenOf(await request.json().catch(() => null))
  const expiresAt = token ? await renewPreviewToken(token, auth.user.id) : null
  if (!expiresAt) return fail(404, { code: 'preview_expired', message: 'This preview key ran out. The panel asks for a new one.' })
  return ok({ expiresAt: expiresAt.toISOString() })
}

/** The panel closed. */
export async function DELETE(request: Request) {
  const auth = await requireUser(request)
  if ('response' in auth) return auth.response
  const token = tokenOf(await request.json().catch(() => null))
  if (token) await revokePreviewToken(token, auth.user.id)
  return ok({ revoked: Boolean(token) })
}
