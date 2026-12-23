import { NextResponse } from 'next/server'
import { isLocale, SOURCE_LOCALE, type Snapshot } from '@norav/content-schema'
import { queryOne } from '@/lib/db'
import { withCors } from '@/lib/http'
import { buildPublication } from '@/lib/publish'
import { readPreviewToken } from '@/lib/preview'
import { scopeSnapshot } from '@/lib/preview-scope'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * The draft, as the site would render it.
 *
 * The same builder publishing runs, without the storing — so what a preview
 * shows and what a publish would produce cannot drift. It adds what a publish
 * leaves out, each piece flagged, and leaves out any of those that is broken.
 * Never cached: a draft that is one edit old is the one thing a preview must
 * not show. A key from the panel beside the editor shows its own page's draft
 * and the published site around it (`scopeSnapshot`). The key comes in a
 * header, since an address is written to request logs.
 */
export async function GET(request: Request) {
  const url = new URL(request.url)
  const token = /^Bearer (\S+)$/i.exec(request.headers.get('authorization') ?? '')?.[1] ?? null

  const access = await readPreviewToken(token)
  if (!access.valid) {
    return withCors(
      NextResponse.json(
        { error: { code: 'preview_expired', message: 'This preview link is no longer valid.' } },
        { status: 401 },
      ),
      request,
    )
  }

  const locale = url.searchParams.get('locale') ?? SOURCE_LOCALE
  if (!isLocale(locale)) {
    return withCors(
      NextResponse.json(
        { error: { code: 'invalid_locale', message: `Unsupported locale "${locale}".` } },
        { status: 400 },
      ),
      request,
    )
  }

  // Draft pages, hidden sections and posts not out yet come too, flagged, so
  // the site can show what is not live and say so.
  const built = await buildPublication(undefined, { preview: true })
  if (built.ok === false) {
    return withCors(
      NextResponse.json(
        {
          error: {
            code: 'draft_invalid',
            message: 'The draft cannot be rendered yet.',
            fields: built.problems,
          },
        },
        { status: 422 },
      ),
      request,
    )
  }

  const draft = built.payload.locales[locale]
  const snapshot = access.scope === null ? draft : scopeSnapshot(draft, await publishedSnapshot(locale), access.scope)
  return withCors(
    NextResponse.json(snapshot, {
      headers: { 'Cache-Control': 'no-store' },
    }),
    request,
  )
}

async function publishedSnapshot(locale: string): Promise<Snapshot | null> {
  const row = await queryOne<{ snapshot: Snapshot | null }>(
    `select payload->'locales'->$1 as snapshot from publications order by version desc limit 1`,
    [locale],
  )
  return row?.snapshot ?? null
}

/** Asked by the browser before the key's header may cross from the site. */
export async function OPTIONS(request: Request) {
  return withCors(
    new NextResponse(null, { status: 204, headers: { 'Access-Control-Allow-Headers': 'Authorization' } }),
    request,
  )
}
