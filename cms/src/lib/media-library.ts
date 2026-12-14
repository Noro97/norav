import { extname } from 'node:path'
import { errorMessage, recordQuietFailure } from './audit'
import { queryOne, withTransaction } from './db'
import { repointReferences } from './content-references'
import { getStorage } from './storage'
import { inspectSvg } from './svg'

/**
 * The library's rows. Every way a file can arrive ends here, through the server or
 * straight to the blob store, so they can't disagree about what a row holds.
 */
export interface StoredUpload {
  key: string
  url: string
  mime: string
  width: number | null
  height: number | null
  bytes: number
}

const LIVE_FILE_COLUMNS = `url, storage_key, mime, width, height, size_bytes::text, alt, caption, name, source, licence, tags`

export interface LiveFile {
  url: string
  storage_key: string
  mime: string
  width: number | null
  height: number | null
  size_bytes: string | null
  alt: Record<string, string>
  caption: Record<string, string>
  name: string
  source: string
  licence: string
  tags: string[]
}

/**
 * Dimensions let the site reserve layout space, which is the difference between a
 * smooth load and a jumping page. An SVG's come from its own attributes, read while
 * checking it is safe to store. Other images are measured. A video and a PDF have
 * none to read here.
 */
export async function inspectFile(
  mime: string,
  bytes: Buffer,
): Promise<{ width: number | null; height: number | null; problem?: string }> {
  if (mime === 'image/svg+xml') {
    const svg = inspectSvg(bytes)
    return { width: svg.width, height: svg.height, ...(svg.problem ? { problem: svg.problem } : {}) }
  }
  if (!mime.startsWith('image/')) return { width: null, height: null }
  try {
    const sharp = (await import('sharp')).default
    const metadata = await sharp(bytes).metadata()
    // The size it's shown at: a phone photo stored on its side is turned by its
    // EXIF orientation, and a figure's frame has to match what the browser draws.
    const shown = metadata.autoOrient ?? metadata
    return { width: shown.width ?? null, height: shown.height ?? null }
  } catch (error) {
    console.warn('[media] could not read dimensions', error)
    return { width: null, height: null }
  }
}

/** A readable name for a new file: the one it was uploaded under, without its extension or dashes. */
export function displayName(name: string): string {
  return name
    .slice(0, name.length - extname(name).length)
    .replace(/[-_]+/g, ' ')
    .trim()
    .slice(0, 200)
}

/**
 * A new file has a name and no alt text: a file name says nothing about what
 * a picture shows, and an empty alt is what makes the library ask for one.
 */
export async function addFile(upload: StoredUpload, name: string): Promise<string | undefined> {
  const created = await queryOne<{ id: string }>(
    `insert into media (storage_key, url, mime, width, height, size_bytes, name)
     values ($1, $2, $3, $4, $5, $6, $7) returning id`,
    [upload.key, upload.url, upload.mime, upload.width, upload.height, upload.bytes, displayName(name)],
  )
  return created?.id
}

export async function findLiveFile(id: string): Promise<LiveFile | undefined> {
  return (
    (await queryOne<LiveFile>(
      `select ${LIVE_FILE_COLUMNS} from media where id = $1 and deleted_at is null`,
      [id],
    )) ?? undefined
  )
}

/**
 * Takes away the bytes a refused replace stored. A failure is recorded rather
 * than thrown: the refusal is still the answer, and the bytes are only spare.
 */
export async function removeUnused(key: string): Promise<void> {
  try {
    await getStorage().remove(key)
  } catch (error) {
    console.warn('[media] could not remove the upload a refused replace left', key, error)
    await recordQuietFailure('media.purge.failed', { storageKey: key, during: 'replace', error: errorMessage(error) })
  }
}

/** Why a replace was refused, in words for the admin. */
export type SwapRefusal = { code: 'not_found' | 'poster_in_use'; message: string }

/**
 * Swap the bytes behind a library entry, and carry every reference across.
 *
 * The alternative is uploading the new file and choosing it again everywhere
 * the old one appeared — eight places for one bento illustration, and no way
 * to tell whether you got them all. This keeps the entry and repoints the
 * content in the same request, so a replacement is either complete or refused.
 *
 * The entry is read and locked inside the transaction, so two replaces at once
 * queue rather than each carrying the content from bytes the other retired.
 * A picture some video shows as its poster stays a picture.
 *
 * Returns how many places in the content now point at the new file.
 */
export async function swapFile(id: string, upload: StoredUpload): Promise<{ repointed: number } | SwapRefusal> {
  return withTransaction(async (tx) => {
    const existing = await tx.queryOne<LiveFile>(`select ${LIVE_FILE_COLUMNS} from media where id = $1 and deleted_at is null for update`, [id])
    if (!existing) return { code: 'not_found', message: 'That file is not in the library.' }
    if (!upload.mime.startsWith('image/')) {
      const video = await tx.queryOne<{ name: string }>(
        `select coalesce(nullif(name, ''), regexp_replace(url, '^.*/', '')) as name
           from media where poster_id = $1 and deleted_at is null limit 1`,
        [id],
      )
      if (video) {
        return {
          code: 'poster_in_use',
          message: `This picture is the poster of ${video.name}. Replace it with another picture, or choose a different poster there first.`,
        }
      }
    }

    // A focal point was chosen on the old picture, and a new one may frame its
    // subject anywhere, so it starts again from the centre. Only a video has a poster.
    await tx.query(
      `update media set storage_key = $1, url = $2, mime = $3, width = $4, height = $5, size_bytes = $6,
                        focal_x = null, focal_y = null,
                        poster_id = case when $3 like 'video/%' then poster_id end
        where id = $7`,
      [upload.key, upload.url, upload.mime, upload.width, upload.height, upload.bytes, id],
    )

    const repointed = await repointReferences(existing.url, upload.url, tx)

    // The old bytes outlive the drafts that named them: the live publication,
    // and the snapshot baked into the site, still do until the next publish. So
    // they become a row of their own in the trash, an earlier version of this
    // entry, restorable until the sweep after the trash window takes them. All
    // in one transaction, so a failure leaves the entry and the content as they
    // were.
    await tx.query(
      `insert into media (storage_key, url, mime, width, height, size_bytes, alt, caption, name, source, licence,
                          tags, replaced_by, deleted_at)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, now())`,
      [
        existing.storage_key,
        existing.url,
        existing.mime,
        existing.width,
        existing.height,
        existing.size_bytes,
        JSON.stringify(existing.alt),
        JSON.stringify(existing.caption),
        existing.name,
        existing.source,
        existing.licence,
        existing.tags,
        id,
      ],
    )

    return { repointed }
  })
}
