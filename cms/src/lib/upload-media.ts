import { apiFetch, jsonInit, withSignIn } from './api-client'
import { goesDirect, MIME_EXTENSIONS, uploadProblem } from './media-types'

/** Past this a dropped connection retries one part instead of the whole file. */
const MULTIPART_ABOVE = 8 * 1024 * 1024

export type UploadResult = { ok: true; id?: string; repointed?: number } | { ok: false; message: string }

interface UploadOptions {
  /** Where the library keeps its files: what `GET /api/admin/media` says. */
  storage: string
  /** The library entry this file takes over, if it's a replacement. */
  replaces?: string
  onProgress?: (percent: number) => void
}

/** Sends one file by whichever route it needs. See `media-types` for why there are two. */
export async function uploadMedia(file: File, options: UploadOptions): Promise<UploadResult> {
  const problem = uploadProblem(file.type, file.size)
  if (problem) return { ok: false, message: `${file.name}: ${problem.message}` }

  try {
    const response = goesDirect(file.type, file.size, options.storage)
      ? await sendDirect(file, options)
      : await withSignIn(() => sendThroughServer(file, options))
    const body = await response.json().catch(() => null)
    if (!response.ok) return { ok: false, message: body?.error?.message ?? `Could not upload ${file.name}.` }
    return { ok: true, id: body?.data?.id, repointed: body?.data?.repointed }
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : `Could not upload ${file.name}.` }
  }
}

/**
 * Through the CMS's own function. A request rather than `fetch`, because only
 * it reports how much of the body has gone, which is what the queue shows.
 */
function sendThroughServer(file: File, { replaces, onProgress }: UploadOptions): Promise<Response> {
  const form = new FormData()
  form.append('file', file)
  const path = replaces ? `/api/admin/media/${replaces}/replace` : '/api/admin/media'
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest()
    request.open('POST', path)
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress?.(Math.round((event.loaded / event.total) * 100))
    }
    request.onload = () =>
      resolve(
        new Response(request.responseText, {
          status: request.status,
          headers: { 'Content-Type': request.getResponseHeader('Content-Type') ?? 'application/json' },
        }),
      )
    request.onerror = () => reject(new Error(`The connection dropped while sending ${file.name}.`))
    request.send(form)
  })
}

async function sendDirect(file: File, { replaces, onProgress }: UploadOptions): Promise<Response> {
  // The blob client asks for its token with its own `fetch`, which can't offer to sign in. This asks first.
  const session = await apiFetch('/api/auth/me')
  if (!session.ok) return session
  const { upload } = await import('@vercel/blob/client')
  const blob = await upload(`media/${crypto.randomUUID()}${MIME_EXTENSIONS[file.type]}`, file, {
    access: 'public',
    contentType: file.type,
    handleUploadUrl: '/api/admin/media/direct',
    multipart: file.size > MULTIPART_ABOVE,
    onUploadProgress: ({ percentage }) => onProgress?.(Math.round(percentage)),
  })
  return apiFetch('/api/admin/media/register', jsonInit('POST', { url: blob.url, name: file.name, replaces }))
}
