import { z } from 'zod'
import { LOCALES } from './locales'

/**
 * The publish contract.
 *
 * A publication is one immutable, fully-resolved document per locale: no ids to
 * chase, no joins, no fallback logic left for the client. The site can render it
 * straight from the bundle, and rolling back is picking an older version.
 */

export const localeSchema = z.enum(LOCALES)

export const snapshotBlockSchema = z.object({
  id: z.string(),
  type: z.string(),
  anchorId: z.string().nullable(),
  content: z.record(z.string(), z.unknown()),
  settings: z.record(z.string(), z.unknown()),
  /** Only in a preview: a section hidden in the CMS, shown so its author can see it. */
  preview: z.literal('hidden').optional(),
})

export const snapshotEntrySchema = z.object({
  id: z.string(),
  slug: z.string(),
  data: z.record(z.string(), z.unknown()),
  /** Only in a preview: a post that isn't out, as a draft or with a date to come. */
  preview: z.enum(['draft', 'scheduled']).optional(),
})

export const snapshotPageSchema = z.object({
  slug: z.string(),
  seo: z.record(z.string(), z.unknown()),
  /**
   * The address search should treat as this page's, when it isn't the page's
   * own: a site path already in this snapshot's language, or an https address.
   * Absent: the page's own address, as in every version before A6.
   */
  canonical: z.string().optional(),
  /** Asks search engines to leave the page out of their results. Absent: listed. */
  noindex: z.literal(true).optional(),
  /** Leaves the page out of sitemap.xml. Absent: in it. */
  sitemap: z.literal(false).optional(),
  blocks: z.array(snapshotBlockSchema),
  /** Only in a preview: a page that is a draft in the CMS. */
  preview: z.literal('draft').optional(),
})

/**
 * An old address that sends its reader on. Both ends are already in the
 * snapshot's language: `/ru/old` to `/ru/new` in Russian. `to` is a site path
 * or an https address. The prerender writes a stub at `from`, and the app
 * follows it when it meets that address itself.
 */
export const snapshotRedirectSchema = z.object({
  from: z.string(),
  to: z.string(),
  permanent: z.boolean(),
})

export const snapshotSchema = z.object({
  version: z.number().int().nonnegative(),
  publishedAt: z.string(),
  checksum: z.string(),
  locale: localeSchema,
  settings: z.record(z.string(), z.unknown()),
  pages: z.array(snapshotPageSchema),
  /** Collection rows, already ordered and locale-resolved. */
  collections: z.record(z.string(), z.array(snapshotEntrySchema)),
  /** The CMS's redirects. Absent in every version before A6, and when there are none. */
  redirects: z.array(snapshotRedirectSchema).optional(),
})

/**
 * Tiny document the site polls to decide whether the copy baked into the bundle
 * is still current. Cheap enough to serve with a short TTL.
 */
export const manifestSchema = z.object({
  version: z.number().int().nonnegative(),
  publishedAt: z.string(),
  checksum: z.string(),
})

export type SnapshotBlock = z.infer<typeof snapshotBlockSchema>
export type SnapshotEntry = z.infer<typeof snapshotEntrySchema>
export type SnapshotPage = z.infer<typeof snapshotPageSchema>
export type SnapshotRedirect = z.infer<typeof snapshotRedirectSchema>
export type Snapshot = z.infer<typeof snapshotSchema>
export type ContentManifest = z.infer<typeof manifestSchema>

export function findPage(snapshot: Snapshot, slug: string): SnapshotPage | undefined {
  return snapshot.pages.find((page) => page.slug === slug)
}
