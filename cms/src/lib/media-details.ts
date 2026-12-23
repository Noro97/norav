import { mediaRefId, toMediaRef } from './media-refs'

/**
 * What the library knows about a file that the content can't say for itself,
 * and what publishing adds beside a reference because of it.
 *
 * It runs before references become URLs, while a value still names its file by
 * id, as figure sizes do (`figure-sizes.ts`). Nothing is added for a file that
 * has nothing to add, so content whose files carry no focal point, poster or
 * alt text publishes exactly as it did before the library knew any of them.
 */
export interface FileDetails {
  mime: string
  /** Shares of the width and height from the top left. Null means the centre. */
  focal: { x: number; y: number } | null
  /** For a video, the library image shown until it plays. */
  posterId: string | null
  /** What the library says a picture shows, per locale. */
  alt: Readonly<Record<string, string>>
}

/** A place a value names a library file, for the publish dialog's alt check. */
export interface FileUse {
  id: string
  /** Dot path to the reference inside the value. */
  path: string
  /**
   * The picture has words where it's shown: the content's own (`alt`, or
   * `<key>Alt`, even empty ones, which mark it decorative), or the library's,
   * filled in beside it.
   */
  described: boolean
}

/** Where a crop keeps the focal point in frame, as CSS's `object-position` reads it. */
export function focusPosition(focal: { x: number; y: number }): string {
  const percent = (share: number) => Math.round(Math.min(1, Math.max(0, share)) * 100)
  return `${percent(focal.x)}% ${percent(focal.y)}%`
}

const isImage = (file: FileDetails | undefined): file is FileDetails => Boolean(file?.mime.startsWith('image/'))
const isVideo = (file: FileDetails | undefined): file is FileDetails => Boolean(file?.mime.startsWith('video/'))

/** The keys a video's poster fills when they are empty: a figure's picture, a Lab card's poster. */
const POSTER_KEYS = ['poster', 'image'] as const

const isBlank = (value: unknown) => typeof value === 'string' && value.trim() === ''

/**
 * Adds, beside every reference in a value:
 * - for an image with a focal point, `<key>Focus`, the crop's `object-position`;
 * - for an image the content gives no words of its own, `<key>Alt`, the
 *   library's alt text in the locale `localeAt` names for that place;
 * - for a video with a poster, the poster in an empty `poster` or `image` beside it.
 *
 * `onUse` hears of every reference, the filled posters included.
 */
export function withMediaDetails(
  value: unknown,
  files: ReadonlyMap<string, FileDetails>,
  onUse?: (use: FileUse) => void,
  localeAt?: (path: string) => string | null,
): unknown {
  const walk = (node: unknown, path: string): unknown => {
    if (Array.isArray(node)) return node.map((item, index) => walk(item, join(path, String(index))))
    if (!node || typeof node !== 'object') return node

    const source = node as Record<string, unknown>
    const filled = withPosters(source, files)
    const out: Record<string, unknown> = {}
    for (const [key, item] of Object.entries(filled)) out[key] = walk(item, join(path, key))

    for (const [key, item] of Object.entries(filled)) {
      const id = mediaRefId(item)
      if (!id) continue
      const file = files.get(id)
      const keyPath = join(path, key)
      const ownWords = typeof filled.alt === 'string' || typeof filled[`${key}Alt`] === 'string'
      const libraryWords = isImage(file) && !ownWords ? libraryAlt(file, localeAt?.(keyPath) ?? null) : ''
      if (libraryWords) out[`${key}Alt`] = libraryWords
      onUse?.({ id, path: keyPath, described: ownWords || libraryWords !== '' })
      const focusKey = `${key}Focus`
      if (isImage(file) && file.focal && !(focusKey in filled)) out[focusKey] = focusPosition(file.focal)
    }
    return out
  }
  return walk(value, '')
}

/**
 * What publishing added beside the files of a published value, put back into
 * the same value after a schema has read it: a schema knows neither key, so
 * reading drops them. Any other key it dropped stays out.
 */
export function keepMediaDetails(value: unknown, published: unknown): unknown {
  if (Array.isArray(value)) {
    return Array.isArray(published) ? value.map((item, index) => keepMediaDetails(item, published[index])) : value
  }
  if (!isRecord(value) || !isRecord(published)) return value
  const added = Object.keys(value)
    .flatMap((key) => [`${key}Focus`, `${key}Alt`])
    .filter((key) => !(key in value) && typeof published[key] === 'string')
  return {
    ...Object.fromEntries(Object.entries(value).map(([key, item]) => [key, keepMediaDetails(item, published[key])])),
    ...Object.fromEntries(added.map((key) => [key, published[key]])),
  }
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/** The library's words for a picture in one locale; none where the place has no single locale. */
function libraryAlt(file: FileDetails, locale: string | null): string {
  return locale ? (file.alt[locale]?.trim() ?? '') : ''
}

function withPosters(node: Record<string, unknown>, files: ReadonlyMap<string, FileDetails>): Record<string, unknown> {
  const posterId = Object.values(node)
    .map((item) => files.get(mediaRefId(item) ?? ''))
    .find((file) => isVideo(file) && file.posterId)?.posterId
  if (!posterId) return node
  const key = POSTER_KEYS.find((candidate) => isBlank(node[candidate]))
  return key ? { ...node, [key]: toMediaRef(posterId) } : node
}

function join(path: string, key: string): string {
  return path ? `${path}.${key}` : key
}
