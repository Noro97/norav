import { NextResponse } from 'next/server'
import { queryOne } from '@/lib/db'
import { requireUser } from '@/lib/auth'
import { notFound } from '@/lib/http'
import { downloadName } from '@/lib/media-download'
import { getStorage } from '@/lib/storage'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * A library file as a download, under its name rather than the store's key.
 *
 * The blob store answers `?download=1` with the file as an attachment, so a
 * large video never passes through this function. On the embedded setup the
 * bytes are on this machine and are sent from here.
 */
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireUser(request)
  if ('response' in auth) return auth.response

  const { id } = await context.params
  if (!UUID.test(id)) return notFound('File')
  const file = await queryOne<{ url: string; storage_key: string; mime: string; name: string }>(
    `select url, storage_key, mime, name from media where id = $1 and purged_at is null`,
    [id],
  )
  if (!file) return notFound('File')

  const storage = getStorage()
  if (storage.kind === 'blob') {
    const target = new URL(file.url)
    target.searchParams.set('download', '1')
    return NextResponse.redirect(target, 302)
  }

  const stored = await storage.read?.(file.storage_key)
  if (!stored) return notFound('File')
  const filename = downloadName(file.name, file.storage_key)
  return new NextResponse(new Uint8Array(stored.bytes), {
    headers: {
      'Content-Type': stored.contentType,
      'Content-Disposition': `attachment; filename="${filename.replace(/[^\x20-\x7e]|"/g, '_')}"; filename*=UTF-8''${encodeURIComponent(filename)}`,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  })
}
