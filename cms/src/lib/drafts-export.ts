import { query } from './db'

/**
 * Everything an editor has written, as the working tables hold it: pages,
 * sections, collection rows, posts, settings, redirects, how far each
 * translation was reviewed, and what the library knows about each file (not
 * the files). Rows in the trash come too, marked by
 * `deleted_at`. Who signed in, and the history, stay out.
 *
 * A copy to keep, or to read: it is not a backup the CMS can load again.
 */
export interface DraftsExport {
  exportedAt: string
  pages: unknown[]
  blocks: unknown[]
  entries: unknown[]
  posts: unknown[]
  settings: unknown[]
  redirects: unknown[]
  /** For a section or a row the status is null here: it is on the translation itself. */
  reviews: unknown[]
  media: unknown[]
}

export async function exportDrafts(now: Date = new Date()): Promise<DraftsExport> {
  const [pages, blocks, entries, posts, settings, redirects, reviews, media] = await Promise.all([
    query(`select id, slug, status, seo, canonical, noindex, in_sitemap, deleted_at, created_at, updated_at from pages order by slug`),
    query(
      `select b.id, p.slug as page, b.type, b.position::float8 as position, b.anchor_id, b.is_visible, b.settings,
              b.deleted_at, b.updated_at,
              coalesce(jsonb_object_agg(t.locale, t.content) filter (where t.locale is not null), '{}'::jsonb) as translations
         from blocks b
         join pages p on p.id = b.page_id
         left join block_translations t on t.block_id = b.id
        group by b.id, p.slug
        order by p.slug, b.position`,
    ),
    query(
      `select e.id, e.collection, e.slug, e.position::float8 as position, e.is_visible, e.data, e.deleted_at, e.updated_at,
              coalesce(jsonb_object_agg(t.locale, t.data) filter (where t.locale is not null), '{}'::jsonb) as translations
         from entries e
         left join entry_translations t on t.entry_id = e.id
        group by e.id
        order by e.collection, e.position`,
    ),
    query(
      `select p.id, p.slug, p.status, p.published_at, p.cover, p.tags, p.deleted_at, p.updated_at,
              coalesce(
                jsonb_object_agg(
                  t.locale,
                  jsonb_build_object('title', t.title, 'excerpt', t.excerpt, 'body_html', t.body_html, 'seo', t.seo)
                ) filter (where t.locale is not null),
                '{}'::jsonb
              ) as translations
         from posts p
         left join post_translations t on t.post_id = p.id
        group by p.id
        order by p.created_at`,
    ),
    query(
      `select s.key, s.value, s.updated_at,
              coalesce(jsonb_object_agg(t.locale, t.value) filter (where t.locale is not null), '{}'::jsonb) as translations
         from settings s
         left join setting_translations t on t.key = s.key
        group by s.key
        order by s.key`,
    ),
    query(`select id, from_path, to_path, permanent, note, created_at, updated_at from redirects order by from_path`),
    query(
      `select unit_type, unit_id, locale, status, reviewed_at from translation_reviews order by unit_type, unit_id, locale`,
    ),
    query(
      `select id, url, mime, name, alt, caption, source, licence, tags, width, height, focal_x, focal_y, poster_id,
              deleted_at, created_at
         from media order by created_at`,
    ),
  ])
  return { exportedAt: now.toISOString(), pages, blocks, entries, posts, settings, redirects, reviews, media }
}

/** A dated file name for a download: `norav-drafts-2026-12-14.json`. */
export function exportFileName(kind: string, at: Date): string {
  return `norav-${kind}-${at.toISOString().slice(0, 10)}.json`
}

/** A JSON body the browser saves under `filename` instead of showing it. */
export function jsonDownload(body: unknown, filename: string): Response {
  return new Response(JSON.stringify(body, null, 2), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Cache-Control': 'no-store',
    },
  })
}
