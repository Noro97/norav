import {
  getBlockDefinition,
  getCollectionDefinition,
  LOCALES,
  mergeLocale,
  SOURCE_LOCALE,
  type Locale,
} from '@norav/content-schema'
import type { ListingField, RevealTarget, WorkspaceView } from './admin-route'
import { QUIET_FAILURES, type QuietFailure } from './audit'
import { linkProblem, linksIn, linksInHtml, addressProblem, type ContentLink, type LinkTargets } from './content-links'
import { query, queryOne } from './db'
import { fieldLabel } from './draft-diff'
import { altWarnings } from './media-alt'
import { IN_TRASH, TRASH_DAYS, unusedFiles } from './media-retention'
import { pagePath, SITE_SLUG } from './pages'
import type { MediaUse } from './publish'
import { canonicalProblem, readAddressBook, redirectProblem, listRedirects } from './redirects'
import { isServedIn } from './served-pages'
import { translationMatrix } from './translation-matrix'

/**
 * What in the content needs a person, each item with the way to the field that
 * fixes it. Every check reads a fixed number of queries, whatever there is to
 * find, and lists what a publish would carry: a hidden section's broken link
 * hurts nobody until it is shown.
 */

/** Where an item is fixed: a field in an editor, or a screen. */
export type FixLink = { reveal: RevealTarget } | { view: WorkspaceView }

export interface HealthItem {
  key: string
  /** The thing: a file, a page, a section. */
  label: string
  /** What is wrong with it. */
  detail: string
  /** The languages it is wrong in, when that isn't all of them. */
  locales?: Locale[]
  fix: FixLink
}

export interface HealthCheck {
  /** All there are. `items` may list fewer. */
  total: number
  items: HealthItem[]
}

/** More than this is a project, not a list: the count says how many, the screen behind it has the rest. */
export const LISTED = 30

const checked = (items: readonly HealthItem[]): HealthCheck => ({ total: items.length, items: items.slice(0, LISTED) })

const plural = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`

const DAY = 24 * 60 * 60 * 1000

/** Pictures the publication shows with no alt text in a language. */
export async function missingAlt(uses: readonly MediaUse[]): Promise<HealthCheck> {
  const warnings = await altWarnings(uses)
  return checked(
    warnings.map((warning) => ({
      key: warning.id,
      label: warning.name || 'Untitled file',
      detail: `No alt text. Shown in ${warning.places.join(', ')}`,
      locales: warning.locales,
      fix: { view: { kind: 'media', id: warning.id } },
    })),
  )
}

const LANGUAGE: Record<Locale, string> = { en: 'English', ru: 'Russian' }

/** How many translations are missing or behind, a line for each language and state. */
export async function translationGaps(): Promise<HealthCheck> {
  const matrix = await translationMatrix()
  const lines = matrix.locales.flatMap((locale) =>
    (
      [
        ['missing', 'not translated'],
        ['stale', `behind ${LANGUAGE[SOURCE_LOCALE]}`],
      ] as const
    ).map(([state, words]) => ({
      locale,
      state,
      words,
      count: matrix.items.filter((item) => item.cells[locale]?.state === state).length,
    })),
  )
  return {
    total: lines.reduce((sum, line) => sum + line.count, 0),
    items: lines
      .filter((line) => line.count > 0)
      .map((line) => ({
        key: `${line.locale}:${line.state}`,
        label: LANGUAGE[line.locale],
        detail: `${plural(line.count, 'item')} ${line.words}`,
        fix: { view: { kind: 'translations' } },
      })),
  }
}

type Listing = { title?: string; description?: string; ogImage?: string }

const WORDS: readonly { field: ListingField; name: string; key: keyof Listing }[] = [
  { field: 'title', name: 'search title', key: 'title' },
  { field: 'description', name: 'search description', key: 'description' },
]
const PICTURE: typeof WORDS = [{ field: 'image', name: 'share image', key: 'ogImage' }]

/**
 * Published pages that show something, whose search listing has one of `fields` empty, an item for
 * each page and what it misses. A language with no listing of its own reads
 * the English one, which is a missing translation and counted there.
 */
async function listingsWithout(fields: typeof WORDS): Promise<HealthCheck> {
  const pages = await query<{ id: string; slug: string; seo: Partial<Record<Locale, Listing>> | null }>(
    `select id::text, slug, seo from pages
      where deleted_at is null and status = 'published' and not noindex and slug <> $1
        and exists (select 1 from blocks b where b.page_id = pages.id and b.deleted_at is null and b.is_visible)
      order by slug`,
    [SITE_SLUG],
  )
  return checked(
    pages.flatMap((page) => {
      const gaps = LOCALES.filter((locale) => isServedIn(page.slug, locale)).flatMap((locale) => {
        const listing = page.seo?.[locale]
        const isOwn = listing && Object.values(listing).some((value) => typeof value === 'string' && value.trim())
        if (!isOwn && locale !== SOURCE_LOCALE) return []
        const missing = fields.filter(({ key }) => !listing?.[key]?.trim())
        return missing.length > 0 ? [{ locale, missing }] : []
      })
      const nameOf = (gap: (typeof gaps)[number]) => gap.missing.map(({ name }) => name).join(' or ')
      return [...new Set(gaps.map(nameOf))].map((name): HealthItem => {
        const same = gaps.filter((gap) => nameOf(gap) === name)
        const first = same[0]!
        return {
          key: `${page.id}:${name}`,
          label: pagePath(page.slug),
          detail: `No ${name}`,
          locales: same.map(({ locale }) => locale),
          fix: { reveal: { kind: 'seo', slug: page.slug, locale: first.locale, field: first.missing[0]!.field } },
        }
      })
    }),
  )
}

/** Pages search has no title or description for, so it shows the first section's words or the site's. */
export const incompleteListings = (): Promise<HealthCheck> => listingsWithout(WORDS)

/** Pages with no share image of their own. The site draws a card for each, so nothing is broken. */
export const missingShareImages = (): Promise<HealthCheck> => listingsWithout(PICTURE)

type Translations = Partial<Record<Locale, Record<string, unknown>>>

interface SectionRow {
  id: string
  type: string
  slug: string
  settings: Record<string, unknown>
  translations: Translations
}

interface EntryRow {
  id: string
  collection: string
  slug: string
  data: Record<string, unknown>
  translations: Translations
}

/** The links of one section or row in every language, one read the same in two listed once, in the source. */
function linksByLocale(
  linksOf: (content: unknown) => ContentLink[],
  translations: Translations,
  locales: readonly Locale[],
): { locale: Locale; link: ContentLink }[] {
  const source = translations[SOURCE_LOCALE] ?? {}
  const inSource = linksOf(source)
  const seen = new Set(inSource.map((link) => `${link.source}:${link.field}:${link.value}`))
  return [
    ...inSource.map((link) => ({ locale: SOURCE_LOCALE as Locale, link })),
    ...locales
      .filter((locale) => locale !== SOURCE_LOCALE && translations[locale])
      .flatMap((locale) =>
        linksOf(mergeLocale(source, translations[locale]))
          .filter((link) => !seen.has(`${link.source}:${link.field}:${link.value}`))
          .map((link) => ({ locale, link })),
      ),
  ]
}

/** Every link, page field and reference the site would draw that leads nowhere. */
export async function brokenLinks(): Promise<HealthCheck> {
  const [book, redirects, sections, entries, posts, pages] = await Promise.all([
    readAddressBook({ query, queryOne }),
    listRedirects({ query, queryOne }),
    query<SectionRow & { anchor_id: string | null }>(
      `select b.id::text, b.type, b.anchor_id, p.slug, b.settings,
              coalesce(jsonb_object_agg(t.locale, t.content) filter (where t.locale is not null), '{}'::jsonb) as translations
         from blocks b
         join pages p on p.id = b.page_id
         left join block_translations t on t.block_id = b.id
        where b.deleted_at is null and b.is_visible and p.deleted_at is null and p.status = 'published'
        group by b.id, p.slug
        order by p.slug, b.position`,
    ),
    query<EntryRow>(
      `select e.id::text, e.collection, e.slug, e.data,
              coalesce(jsonb_object_agg(t.locale, t.data) filter (where t.locale is not null), '{}'::jsonb) as translations
         from entries e
         left join entry_translations t on t.entry_id = e.id
        where e.deleted_at is null and e.is_visible
        group by e.id
        order by e.collection, e.position`,
    ),
    query<{ id: string; slug: string; is_out: boolean; bodies: Partial<Record<Locale, string>> }>(
      `select p.id::text, p.slug, p.published_at <= now() as is_out,
              coalesce(jsonb_object_agg(t.locale, t.body_html) filter (where t.locale is not null), '{}'::jsonb) as bodies
         from posts p
         left join post_translations t on t.post_id = p.id
        where p.deleted_at is null and p.status = 'published'
        group by p.id
        order by p.slug`,
    ),
    query<{ id: string; slug: string; canonical: string }>(
      `select id::text, slug, canonical from pages where deleted_at is null and status = 'published' order by slug`,
    ),
  ])

  const targets: LinkTargets = {
    book,
    anchors: sections.reduce((byPath, section) => {
      if (!section.anchor_id) return byPath
      const path = pagePath(section.slug)
      return byPath.set(path, new Set([...(byPath.get(path) ?? []), section.anchor_id]))
    }, new Map<string, ReadonlySet<string>>()),
    published: {
      page: new Set(pages.filter((page) => page.slug !== SITE_SLUG).map((page) => page.id)),
      post: new Set(posts.filter((post) => post.is_out).map((post) => post.id)),
      entry: new Set(entries.map((entry) => entry.id)),
    },
  }

  const inSections = sections.flatMap((section) => {
    const definition = getBlockDefinition(section.type)
    if (!definition) return []
    const locales = LOCALES.filter((locale) => isServedIn(section.slug, locale))
    const links = linksByLocale(
      (content) => linksIn(definition.form, { content, settings: section.settings }),
      section.translations,
      locales,
    )
    return links.flatMap(({ locale, link }, index): HealthItem[] => {
      const problem = linkProblem(link, targets)
      if (!problem) return []
      return [
        {
          key: `${section.id}:${locale}:${index}`,
          label: `${definition.label} on ${pagePath(section.slug)}`,
          detail: `${fieldLabel(definition.form, link.field)}: ${problem}`,
          ...(locale === SOURCE_LOCALE ? {} : { locales: [locale] }),
          fix: { reveal: { kind: 'section', slug: section.slug, id: section.id, locale, field: link.field } },
        },
      ]
    })
  })

  const inEntries = entries.flatMap((entry) => {
    const definition = getCollectionDefinition(entry.collection)
    if (!definition) return []
    // A menu item with an external link ignores its page, and so does the site.
    const ignoresPage = entry.collection === 'navigation' && Boolean(entry.data.external)
    const links = linksByLocale(
      (content) =>
        linksIn(definition.form, { content, data: entry.data }).filter((link) => !(ignoresPage && link.field === 'page')),
      entry.translations,
      LOCALES,
    )
    return links.flatMap(({ locale, link }, index): HealthItem[] => {
      const problem = linkProblem(link, targets)
      if (!problem) return []
      return [
        {
          key: `${entry.id}:${locale}:${index}`,
          label: `${definition.label} · ${entry.slug}`,
          detail: `${fieldLabel(definition.form, link.field)}: ${problem}`,
          ...(locale === SOURCE_LOCALE ? {} : { locales: [locale] }),
          fix: { reveal: { kind: 'row', collection: entry.collection, id: entry.id, locale, field: link.field } },
        },
      ]
    })
  })

  const inPosts = posts.flatMap((post) =>
    LOCALES.flatMap((locale) => {
      const body = post.bodies[locale] ?? ''
      return linksInHtml(body).flatMap((address, index): HealthItem[] => {
        // A bare anchor in a post is a place in the post itself.
        const problem = address.startsWith('#')
          ? body.includes(`id="${address.slice(1)}"`)
            ? null
            : `The text has no place called ${address}.`
          : addressProblem(address, targets)
        if (!problem) return []
        return [
          {
            key: `${post.id}:${locale}:${index}`,
            label: `Post · ${post.slug}`,
            detail: `Text: ${problem}`,
            locales: [locale],
            fix: { reveal: { kind: 'post', id: post.id, locale } },
          },
        ]
      })
    }),
  )

  const inSettings = [
    ...redirects.flatMap((redirect): HealthItem[] => {
      const problem = redirectProblem(redirect, book)
      return problem
        ? [{ key: redirect.id, label: `Redirect from ${redirect.from}`, detail: problem, fix: { view: { kind: 'redirects' } } }]
        : []
    }),
    ...pages.flatMap((page): HealthItem[] => {
      const problem = canonicalProblem(page.canonical, book)
      return problem
        ? [
            {
              key: `${page.id}:canonical`,
              label: pagePath(page.slug),
              detail: `Canonical address: ${problem}`,
              fix: { reveal: { kind: 'seo', slug: page.slug } },
            },
          ]
        : []
    }),
  ]

  return checked([...inSections, ...inEntries, ...inPosts, ...inSettings])
}

const FILE_NAME = `coalesce(nullif(name, ''), regexp_replace(url, '^.*/', ''))`

/** Files no draft and no recent publication names. */
export async function unusedMedia(): Promise<HealthCheck> {
  const { ids } = await unusedFiles()
  if (ids.length === 0) return { total: 0, items: [] }
  const files = await query<{ id: string; name: string }>(
    `select id::text, ${FILE_NAME} as name from media where id = any($1::uuid[]) order by created_at, id limit $2`,
    [ids, LISTED],
  )
  return {
    total: ids.length,
    items: files.map((file) => ({
      key: file.id,
      label: file.name,
      detail: 'Nothing uses it',
      fix: { view: { kind: 'media', id: file.id } },
    })),
  }
}

/** How close to its last day in the trash a file is called out. */
export const LEAVING_DAYS = 7

/** Files in the trash whose last days to be restored have come. */
export async function leavingTrash(now = new Date()): Promise<HealthCheck> {
  const files = await query<{ id: string; name: string; deleted_at: string; total: number }>(
    `select id::text, ${FILE_NAME} as name, deleted_at, count(*) over ()::int as total from media
      where ${IN_TRASH} and deleted_at <= now() - make_interval(days => $1)
      order by deleted_at, id limit $2`,
    [TRASH_DAYS - LEAVING_DAYS, LISTED],
  )
  return {
    total: files[0]?.total ?? 0,
    items: files.map((file) => {
      const left = Math.ceil((new Date(file.deleted_at).getTime() + TRASH_DAYS * DAY - now.getTime()) / DAY)
      return {
        key: file.id,
        label: file.name,
        detail: left <= 1 ? 'Leaves the trash within a day' : `Leaves the trash in ${left} days`,
        fix: { view: { kind: 'media', section: 'trash' } },
      }
    }),
  }
}

export const HIDDEN_DAYS = 30

/**
 * Sections hidden longer than a month: finish them or delete them. Hidden since
 * the newest revision in which the section was still shown, since a revision is
 * the state until its date. One hidden before revisions were kept counts from
 * its last save, which can only say it was hidden later than it was.
 */
export async function longHidden(now = new Date()): Promise<HealthCheck> {
  const sections = await query<{ id: string; type: string; slug: string; since: string; total: number }>(
    `select s.*, count(*) over ()::int as total from (
       select b.id::text, b.type, p.slug,
              coalesce((select max(r.created_at) from revisions r
                         where r.entity_type = 'block' and r.entity_id = b.id and r.entity_key = 'settings'
                           and r.data->>'isVisible' = 'true'), b.updated_at) as since
         from blocks b
         join pages p on p.id = b.page_id
        where b.deleted_at is null and not b.is_visible and p.deleted_at is null and p.status <> 'archived'
     ) s
      where s.since < now() - make_interval(days => $1)
      order by s.since, s.id limit $2`,
    [HIDDEN_DAYS, LISTED],
  )
  return {
    total: sections[0]?.total ?? 0,
    items: sections.map((section) => ({
      key: section.id,
      label: `${getBlockDefinition(section.type)?.label ?? section.type} on ${pagePath(section.slug)}`,
      detail: `Hidden for ${Math.floor((now.getTime() - new Date(section.since).getTime()) / DAY)} days`,
      fix: { reveal: { kind: 'section', slug: section.slug, id: section.id } },
    })),
  }
}

const FAILURE: Record<QuietFailure, (count: number) => string> = {
  'audit.failed': (count) => `${plural(count, 'change')} did not reach the audit log`,
  'media.purge.failed': (count) => `${plural(count, 'retired file')} could not be deleted from storage`,
}

/** What failed without stopping anything, since the last publish. */
export async function quietFailures(): Promise<HealthCheck> {
  const rows = await query<{ action: QuietFailure; count: number }>(
    `select action, count(*)::int as count from audit_log
      where action = any($1)
        and created_at > coalesce((select max(published_at) from publications), '-infinity'::timestamptz)
      group by action order by action`,
    [[...QUIET_FAILURES]],
  )
  return {
    total: rows.reduce((sum, row) => sum + row.count, 0),
    items: rows.map((row) => ({
      key: row.action,
      label: row.action === 'audit.failed' ? 'Audit log' : 'Storage',
      detail: FAILURE[row.action](row.count),
      fix: { view: { kind: 'audit' } },
    })),
  }
}
