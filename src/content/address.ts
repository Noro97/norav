import type { Locale, Snapshot } from '@norav/content-schema'
import { postAt, type Post } from './posts'
import { readPath, SITE_SLUG } from './routing'

/** What this app draws at a slug: a page, a post, or neither, which is its NotFound. */
export interface Resolved {
  exists: boolean
  post: Post | undefined
}

/**
 * A page with nothing on it is not a page. Hiding its last section in the CMS
 * leaves the row in the database and the slug in the snapshot, and rendering
 * that gives a reader a header above an empty screen — which reads as broken
 * rather than as an address that has nothing behind it.
 *
 * Except in preview, where the reader is the person who just made the page
 * and needs to see that it exists and is empty, rather than a 404 that looks
 * like the address was wrong.
 *
 * A post is not a page in the CMS: /writing/<slug> is answered from the
 * `posts` collection, under the Writing page it belongs to.
 *
 * And `site` is never a page, even in preview: it is the footer every page ends
 * with. vercel.json sends /site home and the prerender gives it no file, so the
 * router draws NotFound there too, and the CMS previews it on the home page.
 */
export function resolveSlug(snapshot: Snapshot, slug: string, isPreview: boolean): Resolved {
  if (slug === SITE_SLUG) return { exists: false, post: undefined }
  const page = snapshot.pages.find((candidate) => candidate.slug === slug)
  const exists = page !== undefined && (page.blocks.length > 0 || isPreview)
  const post = page ? undefined : postAt(snapshot, slug)
  return { exists, post }
}

/**
 * Whether this app can draw an address itself, with the copy it holds.
 *
 * Anything else belongs to the server: the Lab's frame and files under
 * /lab/embed, /lab/assets and /lab/posters, rewritten to the Lab's deployment,
 * and the Lab itself until its pages are published; the CV at /cv, a redirect
 * to a file; the other language,
 * whose snapshot this page hasn't loaded; and an address with nothing behind
 * it, which the server answers with a real 404 rather than a NotFound drawn
 * over a 200.
 */
export function rendersHere(pathname: string, snapshot: Snapshot, locale: Locale, isPreview: boolean): boolean {
  const address = readPath(pathname)
  if (address.locale !== locale) return false
  const { exists, post } = resolveSlug(snapshot, address.slug, isPreview)
  return exists || post !== undefined
}
