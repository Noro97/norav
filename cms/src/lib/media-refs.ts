/**
 * How content names a file in the library: `media:<id>`, not its URL.
 *
 * A URL is where the bytes happen to be today. It changes when a file is
 * replaced, it differs between the laptop and production, and a copy of it in
 * the content goes stale without anything noticing. An id is the library entry
 * itself; publishing turns it into whatever URL that entry has at that moment,
 * and refuses when the entry is gone. The site never sees an id.
 *
 * Plain URLs and paths still work — the images that predate the library live
 * in the site's public folder and are referenced by path.
 */
import { DEFAULT_SITE_ORIGIN } from './site-origin'

const REF = /^media:([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i

export function toMediaRef(id: string): string {
  return `media:${id}`
}

/** The library id a value names, or null if it is not a reference. */
export function mediaRefId(value: unknown): string | null {
  return typeof value === 'string' ? (REF.exec(value)?.[1]?.toLowerCase() ?? null) : null
}

// One leading slash, not two: `//host/x` and `/\host/x` (browsers read the
// backslash as a slash) already name a host of their own.
const SITE_PATH = /^\/(?![/\\])/

/**
 * Where the admin can show a value as an image. A reference goes through a
 * redirect, so a thumbnail follows a replaced file without the form knowing.
 * A path is a file in the site's public folder, so it is shown from the site:
 * resolved against the admin's own origin it would find nothing.
 *
 * The site's origin is inlined by `next.config.ts` at build time. Read it here,
 * by its full name, when the function runs: Next replaces that exact text, and
 * tests set it between calls.
 */
export function mediaDisplaySrc(
  value: string,
  site: string = process.env.SITE_CANONICAL_ORIGIN || DEFAULT_SITE_ORIGIN,
): string {
  const id = mediaRefId(value)
  if (id) return `/api/admin/media/${id}/file`
  return SITE_PATH.test(value) ? `${site}${value}` : value
}

/**
 * What a repeater row shows as its picture, or null for a value that isn't an
 * image the admin can draw: plain text, a PDF, an address of some other kind.
 */
export function mediaThumbnailSrc(value: unknown, site?: string): string | null {
  if (typeof value !== 'string') return null
  if (mediaRefId(value)) return mediaDisplaySrc(value, site)
  if (/\.pdf$/i.test(value)) return null
  return /^https?:\/\//.test(value) || SITE_PATH.test(value) ? mediaDisplaySrc(value, site) : null
}

export interface UnresolvedRef {
  /** Dot path to the value, for a publish error an editor can follow. */
  path: string
  id: string
}

/**
 * Replaces every reference in a JSON value with its URL. References to files
 * that are not in `urls` are left in place and reported, so the caller can
 * refuse rather than publish a page with a hole in it.
 */
export function resolveMediaRefs(
  value: unknown,
  urls: ReadonlyMap<string, string>,
): { value: unknown; missing: UnresolvedRef[] } {
  const missing: UnresolvedRef[] = []

  const walk = (node: unknown, path: string): unknown => {
    const id = mediaRefId(node)
    if (id) {
      const url = urls.get(id)
      if (url) return url
      missing.push({ path, id })
      return node
    }
    if (Array.isArray(node)) return node.map((item, index) => walk(item, join(path, String(index))))
    if (node && typeof node === 'object') {
      return Object.fromEntries(
        Object.entries(node as Record<string, unknown>).map(([key, item]) => [key, walk(item, join(path, key))]),
      )
    }
    return node
  }

  return { value: walk(value, ''), missing }
}

function join(path: string, key: string): string {
  return path ? `${path}.${key}` : key
}
