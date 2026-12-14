import { createHash } from 'node:crypto'
import {
  DEFAULT_THEME,
  deriveThemeTokens,
  getBlockDefinition,
  LOCALES,
  mergeLocale,
  profileSchema,
  SOURCE_LOCALE,
  validateBlockContent,
  type Locale,
  type Snapshot,
  type SnapshotBlock,
  type SnapshotEntry,
  themeSchema,
  type SnapshotPage,
} from '@norav/content-schema'
import { query, queryOne, type Queries } from './db'
import { withFigureSizes, type PixelSize } from './figure-sizes'
import { withMediaDetails, type FileDetails } from './media-details'
import { resolveMediaRefs } from './media-refs'
import { missingReferenceMessage, referenceLookup, referencePaths, resolveReferences } from './reference-fields'
import { readingMinutes, resolveHtmlMedia } from './post-html'

/**
 * Turns the working tables into one immutable document per locale.
 *
 * Everything the site would otherwise have to do at runtime happens here once:
 * ordering, visibility filtering, locale fallback, and a full schema check. A
 * publication that passes this function cannot render a broken page.
 */

export interface PublicationPayload {
  locales: Record<Locale, Snapshot>
}

export interface PublishProblem {
  page: string
  block: string
  locale: Locale
  path: string
  message: string
}

/**
 * A library file the publication names, and where. The locale is the one the
 * place is read in, or null for a place every locale reads (site settings).
 */
export interface MediaUse {
  id: string
  page: string
  block: string
  locale: Locale | null
  /** The content gives the picture words of its own beside it. */
  described: boolean
}

export type PublishResult =
  | { ok: true; payload: PublicationPayload; checksum: string; mediaUses: MediaUse[] }
  | { ok: false; problems: PublishProblem[] }

interface BlockRow {
  id: string
  type: string
  anchor_id: string | null
  settings: Record<string, unknown>
  page_slug: string
  translations: Record<string, Record<string, unknown>>
}

interface PostRow {
  id: string
  slug: string
  published_at: string
  cover: string
  tags: string[]
  translations: Record<
    string,
    { title: string; excerpt: string; body_html: string; seo: Record<string, unknown> }
  >
}

interface EntryRow {
  id: string
  collection: string
  slug: string
  data: Record<string, unknown>
  translations: Record<string, Record<string, unknown>>
}

/** Stable key order, so an unchanged site always hashes to the same checksum. */
export function canonical(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value) ?? 'null'
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`
  const entries = Object.entries(value as Record<string, unknown>).sort(([a], [b]) =>
    a < b ? -1 : a > b ? 1 : 0,
  )
  return `{${entries.map(([key, item]) => `${JSON.stringify(key)}:${canonical(item)}`).join(',')}}`
}

/**
 * `db` is the connection to read through: a publish passes its transaction, so
 * the drafts it builds are the ones it checks and writes under the lock.
 */
export async function buildPublication(db: Queries = { query, queryOne }): Promise<PublishResult> {
  const pages = await db.query<{ id: string; slug: string; seo: Record<string, unknown> }>(
    `select id, slug, seo from pages where status = 'published' order by slug`,
  )

  const blocks = await db.query<BlockRow>(
    `select b.id, b.type, b.anchor_id, b.settings, p.slug as page_slug,
            coalesce(jsonb_object_agg(t.locale, t.content) filter (where t.locale is not null), '{}'::jsonb) as translations
       from blocks b
       join pages p on p.id = b.page_id
       left join block_translations t on t.block_id = b.id
      where b.deleted_at is null and b.is_visible and p.status = 'published'
      group by b.id, p.slug, b.position
      order by p.slug, b.position`,
  )

  const entries = await db.query<EntryRow>(
    `select e.id, e.collection, e.slug, e.data,
            coalesce(jsonb_object_agg(t.locale, t.data) filter (where t.locale is not null), '{}'::jsonb) as translations
       from entries e
       left join entry_translations t on t.entry_id = e.id
      where e.deleted_at is null and e.is_visible
      group by e.id
      order by e.collection, e.position`,
  )

  // Content names library files by id; the site gets the URL each has now.
  // Only live rows: a reference to a deleted file is a hole, not a URL.
  const media = await db.query<{
    id: string
    url: string
    mime: string
    width: number | null
    height: number | null
    focal_x: number | null
    focal_y: number | null
    poster_id: string | null
    alt: Record<string, string>
  }>(`select id, url, mime, width, height, focal_x, focal_y, poster_id, alt from media where deleted_at is null`)
  const mediaUrls = new Map(media.map((row) => [row.id, row.url]))
  // A focal point, alt text and a video's poster are added beside the reference.
  // A poster in the trash is no poster: the video goes out without one rather
  // than holding the publish on a file nobody picked for it.
  const mediaDetails = new Map(
    media.map((row): [string, FileDetails] => [
      row.id,
      {
        mime: row.mime,
        focal: row.focal_x === null || row.focal_y === null ? null : { x: row.focal_x, y: row.focal_y },
        posterId: row.poster_id && mediaUrls.has(row.poster_id) ? row.poster_id : null,
        alt: row.alt,
      },
    ]),
  )
  // What the library measured at upload, so a figure can hold its frame before
  // the file arrives. A file it could not measure has no entry.
  const mediaSizes = new Map(
    media.flatMap((row): [string, PixelSize][] =>
      row.width && row.height ? [[row.id, { width: row.width, height: row.height }]] : [],
    ),
  )

  const problems: PublishProblem[] = []
  const mediaUses: MediaUse[] = []
  /**
   * Resolves a value's references, recording any that point at nothing, and
   * every file it names. `localized` is false for a value every locale reads
   * the same; one keyed by locale at its top, as a search listing is, says
   * which locale each part belongs to.
   */
  const withMedia = <T>(value: T, where: Omit<PublishProblem, 'path' | 'message'>, localized = true): T => {
    const localeAt = (path: string): Locale | null => {
      const head = path.split('.')[0] as Locale
      return localized ? where.locale : LOCALES.includes(head) ? head : null
    }
    const detailed = withMediaDetails(
      value,
      mediaDetails,
      (use) => mediaUses.push({ id: use.id, page: where.page, block: where.block, locale: localeAt(use.path), described: use.described }),
      localeAt,
    )
    const resolved = resolveMediaRefs(detailed, mediaUrls)
    for (const miss of resolved.missing) {
      problems.push({
        ...where,
        path: miss.path,
        message: 'Points at a file that is no longer in the media library. Choose another.',
      })
    }
    return resolved.value as T
  }

  // Only posts whose date has come: a later date is how a post is scheduled,
  // and it goes out with the first publish after that moment.
  const posts = await db.query<PostRow>(
    `select p.id, p.slug, p.published_at, p.cover, p.tags,
            coalesce(
              jsonb_object_agg(
                t.locale,
                jsonb_build_object('title', t.title, 'excerpt', t.excerpt, 'body_html', t.body_html, 'seo', t.seo)
              ) filter (where t.locale is not null),
              '{}'::jsonb
            ) as translations
       from posts p
       left join post_translations t on t.post_id = p.id
      where p.deleted_at is null and p.status = 'published' and p.published_at <= now()
      group by p.id
      order by p.published_at desc`,
  )

  const settingsRows = await db.query<{ key: string; value: unknown }>(`select key, value from settings`)
  const settings = Object.fromEntries(
    settingsRows.map((row) => [
      row.key,
      withMedia(row.value, { page: '(site settings)', block: row.key, locale: SOURCE_LOCALE }, false),
    ]),
  )

  problems.push(...profileProblems(settings.profile))

  // The palette is two decisions in the database and a full set of CSS
  // variables on the page. Deriving here means the site writes what it is told
  // and never computes a colour — and a malformed theme falls back to the
  // shipped one rather than publishing a page nobody can read.
  const parsedTheme = themeSchema.safeParse(settings.theme)
  const theme = parsedTheme.success ? parsedTheme.data : DEFAULT_THEME
  settings.theme = { ...theme, tokens: deriveThemeTokens(theme) }

  const publishedAt = new Date().toISOString()

  const locales = {} as Record<Locale, Snapshot>

  // A page's search listing holds every locale at once, so it is resolved once,
  // not per locale. A share image can be a library file, named by id.
  const seoOf = new Map(
    pages.map((page) => [
      page.slug,
      withMedia(page.seo, { page: page.slug, block: '(search listing)', locale: SOURCE_LOCALE }, false),
    ]),
  )

  for (const locale of LOCALES) {
    // A card names a page, a post or a row by id; each language gets what that item says in it.
    const lookup = referenceLookup({ pages, posts, entries }, locale)
    const pageDocs: SnapshotPage[] = pages.map((page) => {
      const pageBlocks: SnapshotBlock[] = []

      for (const block of blocks.filter((b) => b.page_slug === page.slug)) {
        const definition = getBlockDefinition(block.type)
        if (!definition) {
          problems.push({
            page: page.slug,
            block: block.type,
            locale,
            path: 'type',
            message: `Unknown block type "${block.type}" — it is in the database but not in the registry.`,
          })
          continue
        }

        // The source locale owns structure; other locales only overlay leaves.
        //
        // The defaults are a starting point for a *new* block, never a merge
        // base: merging onto them would clamp every array to the length the
        // default happens to have, quietly dropping rows the editor added.
        const source = block.translations[SOURCE_LOCALE] ?? definition.defaults.content
        const content =
          locale === SOURCE_LOCALE ? source : mergeLocale(source, block.translations[locale])

        const result = validateBlockContent(block.type, content)
        if (!result.ok) {
          for (const issue of result.issues) {
            problems.push({ page: page.slug, block: block.type, locale, ...issue })
          }
          continue
        }

        // Sizes first, while a figure still names its file by id.
        const sized = withFigureSizes(block.type, result.data as Record<string, unknown>, mediaSizes)
        // Cards before files, so a card's picture is resolved with the rest.
        const linked = resolveReferences(sized, lookup, referencePaths(definition.form))
        for (const miss of linked.missing) {
          problems.push({ page: page.slug, block: block.type, locale, path: miss.path, message: missingReferenceMessage(miss.kind) })
        }
        pageBlocks.push({
          id: block.id,
          type: block.type,
          anchorId: block.anchor_id,
          content: withMedia(linked.value as Record<string, unknown>, { page: page.slug, block: block.type, locale }),
          settings: withMedia(block.settings, { page: page.slug, block: block.type, locale }),
        })
      }

      return { slug: page.slug, seo: seoOf.get(page.slug) ?? {}, blocks: pageBlocks }
    })

    const collections: Record<string, SnapshotEntry[]> = {}
    for (const entry of entries) {
      // `entry.data` and the translations hold disjoint keys — the
      // non-localized columns and the translated ones — so they compose rather
      // than merge. Only the translations overlay each other.
      const source = entry.translations[SOURCE_LOCALE] ?? {}
      const localized =
        locale === SOURCE_LOCALE ? source : mergeLocale(source, entry.translations[locale])
      ;(collections[entry.collection] ??= []).push({
        id: entry.id,
        slug: entry.slug,
        data: withMedia(
          { ...entry.data, ...localized },
          { page: `(${entry.collection})`, block: entry.slug, locale },
        ),
      })
    }

    // Posts are written in English first. A post with no Russian copy yet
    // publishes its English under /ru rather than being missing there.
    collections.posts = posts.flatMap((post): SnapshotEntry[] => {
      const copy = post.translations[locale]?.title
        ? post.translations[locale]
        : post.translations[SOURCE_LOCALE]
      const where = { page: '(posts)', block: post.slug, locale }
      if (!copy?.title.trim() || !copy.body_html.trim()) {
        problems.push({ ...where, path: 'body', message: 'A published post needs a title and a body.' })
        return []
      }
      const body = resolveHtmlMedia(copy.body_html, mediaUrls)
      for (const id of body.missing) {
        problems.push({
          ...where,
          path: 'body',
          message: `An image in the text (${id}) is no longer in the media library.`,
        })
      }
      return [
        {
          id: post.id,
          slug: post.slug,
          data: withMedia(
            {
              title: copy.title,
              excerpt: copy.excerpt,
              bodyHtml: body.html,
              cover: post.cover,
              tags: post.tags,
              publishedAt: new Date(post.published_at).toISOString(),
              readingMinutes: readingMinutes(copy.body_html),
              seo: copy.seo,
              // Which language the copy is actually in, so the site can mark
              // an English post under /ru for a screen reader.
              lang: post.translations[locale]?.title ? locale : SOURCE_LOCALE,
            },
            where,
          ),
        },
      ]
    })

    locales[locale] = {
      version: 0, // replaced with the row id once the publication is inserted
      publishedAt,
      checksum: '',
      locale,
      settings,
      pages: pageDocs,
      collections,
    }
  }

  if (problems.length > 0) return { ok: false, problems }

  const payload: PublicationPayload = { locales }
  const checksum = checksumOf(payload)
  for (const locale of LOCALES) {
    const snapshot = locales[locale]
    if (snapshot) snapshot.checksum = checksum
  }

  return { ok: true, payload, checksum, mediaUses }
}

/**
 * Hashes the content only. Version, checksum and publish time are metadata:
 * including them would make every publish look like a change, and a restore
 * of identical content look like new content.
 */
export function checksumOf(payload: PublicationPayload): string {
  return createHash('sha256')
    .update(
      canonical(
        LOCALES.map((locale) => {
          const snapshot = payload.locales[locale]
          return snapshot
            ? {
                locale,
                settings: snapshot.settings,
                pages: snapshot.pages,
                collections: snapshot.collections,
              }
            : null
        }),
      ),
    )
    .digest('hex')
}

/**
 * The site's metadata and the terminal read the profile as it's published, and have
 * nothing to fall back on, so a bad or missing one is refused like a broken block.
 */
export function profileProblems(profile: unknown): PublishProblem[] {
  const parsed = profileSchema.safeParse(profile)
  if (parsed.success) return []
  return parsed.error.issues.map((issue) => ({
    page: '(site settings)',
    block: 'profile',
    locale: SOURCE_LOCALE,
    path: issue.path.join('.'),
    message: issue.message,
  }))
}

/** Stamps the assigned version into each locale document. */
export function stampVersion(payload: PublicationPayload, version: number): PublicationPayload {
  for (const locale of LOCALES) {
    const snapshot = payload.locales[locale]
    if (snapshot) snapshot.version = version
  }
  return payload
}
