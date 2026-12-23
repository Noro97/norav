import {
  fromPathProblem,
  inLocale,
  isHttpsAddress,
  isRedirectedByServer,
  isServerPath,
  SITE_PATH,
  tidyPath,
  type Locale,
  type SnapshotRedirect,
} from '@norav/content-schema'
import type { Queries } from './db'
import { pagePath, SITE_SLUG } from './pages'

export interface Redirect {
  id: string
  from: string
  to: string
  permanent: boolean
  note: string
  updatedAt: string
}

/** A redirect as the screen lists it: what it is, and why it isn't published when it isn't. */
export interface ListedRedirect extends Redirect {
  problem: string | null
}

/**
 * The site's addresses of the moment, which every check reads: a redirect is
 * right or wrong only against the pages, posts and other redirects there are.
 */
export interface AddressBook {
  /** Pages not in the trash, by path. `site` has no address. */
  pages: ReadonlyMap<string, { published: boolean; empty: boolean }>
  /** Posts that are out, by path. */
  posts: ReadonlySet<string>
  /** Redirects, from → to. */
  redirects: ReadonlyMap<string, string>
}

export type Target =
  | { kind: 'page' | 'post' | 'server'; path: string }
  | { kind: 'external'; url: string }

const OWN_SITE = /^https:\/\/(?:www\.)?norav\.dev(?=\/|$)/i
const LOCALE_HEAD = /^\/ru(?:\/|$)/

/** An address an editor typed, tidied: an https address on this site becomes the path it names. */
export function tidyAddress(value: string): string {
  const tidy = tidyPath(value)
  if (!OWN_SITE.test(tidy)) return tidy
  return tidyPath(tidy.replace(OWN_SITE, '') || '/')
}

/**
 * Where an address leads, or why it leads nowhere. A page has to be published
 * and hold a section, since the site draws nothing at an empty one. Another
 * redirect's "from" is refused rather than followed: with no chains there can
 * be no loops, and the reader takes one hop.
 */
export function resolveTarget(value: string, book: AddressBook): Target | { problem: string } {
  const to = tidyAddress(value)
  if (isHttpsAddress(to)) return { kind: 'external', url: to }
  if (!SITE_PATH.test(to) || /[?#]/.test(to)) {
    return { problem: 'A path on this site such as /work, or an address starting with https://' }
  }
  if (LOCALE_HEAD.test(to)) return { problem: 'Write it without /ru: the Russian page gets its own address.' }
  const page = book.pages.get(to)
  if (page) {
    if (!page.published) return { problem: `${to} is not published. Publish it first, or choose another page.` }
    if (page.empty) return { problem: `${to} has no sections, so the site shows nothing there.` }
    return { kind: 'page', path: to }
  }
  if (book.posts.has(to)) return { kind: 'post', path: to }
  if (isServerPath(to)) return { kind: 'server', path: to }
  const next = book.redirects.get(to)
  if (next !== undefined) return { problem: `${to} redirects too, to ${next}. Point this one there instead.` }
  return { problem: `Nothing on the site answers at ${to}.` }
}

export interface RedirectProblems {
  from?: string
  to?: string
}

/** What is wrong with a redirect, by field. Empty when it can be saved and published. */
export function redirectProblems(input: { from: string; to: string }, book: AddressBook): RedirectProblems {
  const problems: RedirectProblems = {}
  const from = tidyPath(input.from)
  const fromProblem =
    fromPathProblem(from) ??
    (book.pages.has(from) ? `A page lives at ${from}. A redirect can’t hide it.` : null) ??
    (book.posts.has(from) ? `A post lives at ${from}. A redirect can’t hide it.` : null)
  if (fromProblem) problems.from = fromProblem

  const target = resolveTarget(input.to, book)
  if ('problem' in target) problems.to = target.problem
  else if (target.kind !== 'external' && target.path === from) problems.to = 'It would send the reader back where they started.'
  return problems
}

/** The first problem a redirect has today, for the list; null when it publishes. */
export function redirectProblem(redirect: Pick<Redirect, 'id' | 'from' | 'to'>, book: AddressBook): string | null {
  const others = new Map([...book.redirects].filter(([from]) => from !== redirect.from))
  const problems = redirectProblems(redirect, { ...book, redirects: others })
  return problems.from ?? problems.to ?? null
}

/**
 * The drafts' redirects that lead somewhere a publication answers: another
 * site, a server path, or one of its pages or posts, and that start where it
 * has none, since a redirect would hide what is there. For a publish of some
 * pages only, whose pages and posts are partly the live ones. One that follows
 * a page or a post to an address not published yet leads where the `live` one
 * from the same address does until then.
 */
export function answeredRedirects(
  drafts: { redirects?: readonly SnapshotRedirect[] },
  pages: readonly { slug: string; blocks: readonly unknown[] }[],
  posts: readonly { slug: string }[],
  locale: Locale,
  live: readonly SnapshotRedirect[] = [],
): SnapshotRedirect[] {
  const addressed = pages.filter((page) => page.slug !== SITE_SLUG)
  const addressOf = (page: { slug: string }) => inLocale(pagePath(page.slug), locale)
  const postAddresses = posts.map((post) => inLocale(`/writing/${post.slug}`, locale))
  const answered = new Set([...addressed.filter((page) => page.blocks.length > 0).map(addressOf), ...postAddresses])
  const taken = new Set([...addressed.map(addressOf), ...postAddresses])
  // vercel.json answers a target it redirects itself, such as /ru/lab/thermal, whose page this language doesn't carry.
  const works = (redirect: SnapshotRedirect) =>
    !taken.has(tidyPath(redirect.from)) &&
    (isHttpsAddress(redirect.to) ||
      isServerPath(redirect.to) ||
      isRedirectedByServer(tidyPath(redirect.to)) ||
      answered.has(tidyPath(redirect.to)))
  const liveFrom = new Map(live.map((redirect) => [redirect.from, redirect]))
  return (drafts.redirects ?? []).flatMap((redirect) => {
    const was = liveFrom.get(redirect.from)
    if (works(redirect)) return [redirect]
    return was && works(was) ? [was] : []
  })
}

/** A target in a language: a page or a post under its prefix, a server path or another site as written. */
export function targetIn(target: Target, locale: Locale): string {
  if (target.kind === 'external') return target.url
  return target.kind === 'server' ? target.path : inLocale(target.path, locale)
}

/**
 * The redirects a publish carries in one language: only those that check out
 * against what it publishes, each end in that language. One that doesn't is
 * left out rather than refusing the publish; the Redirects screen says why.
 */
export function publishedRedirects(redirects: readonly Redirect[], book: AddressBook, locale: Locale): SnapshotRedirect[] {
  return redirects.flatMap((redirect) => {
    if (redirectProblem(redirect, book)) return []
    const target = resolveTarget(redirect.to, book)
    if ('problem' in target) return []
    return [{ from: inLocale(tidyPath(redirect.from), locale), to: targetIn(target, locale), permanent: redirect.permanent }]
  })
}

/**
 * Why a page's canonical can't be what was typed, or null. It is a page or a
 * post of this site, which search can read, or an https address elsewhere.
 */
export function canonicalProblem(value: string, book: AddressBook): string | null {
  if (!value) return null
  const target = resolveTarget(value, book)
  if ('problem' in target) return target.problem
  return target.kind === 'server' ? 'Choose a page or a post of this site, or an https address.' : null
}

/** A page's canonical in a language, or undefined for its own address: also when it no longer resolves. */
export function canonicalIn(value: string, ownPath: string, book: AddressBook, locale: Locale): string | undefined {
  if (!value || tidyAddress(value) === ownPath) return undefined
  const target = resolveTarget(value, book)
  if ('problem' in target || target.kind === 'server') return undefined
  return targetIn(target, locale)
}

interface PageAddress {
  slug: string
  status: string
  blocks: number
}

/** The book from rows already read: pages with their live, visible sections, posts that are out, and redirects. */
export function addressBookOf(pages: readonly PageAddress[], posts: readonly string[], redirects: readonly Pick<Redirect, 'from' | 'to'>[]): AddressBook {
  return {
    pages: new Map(
      pages
        .filter((page) => page.slug !== SITE_SLUG)
        .map((page) => [pagePath(page.slug), { published: page.status === 'published', empty: page.blocks === 0 }]),
    ),
    posts: new Set(posts.map((slug) => `/writing/${slug}`)),
    redirects: new Map(redirects.map((redirect) => [tidyPath(redirect.from), redirect.to])),
  }
}

/**
 * Redirects that led to an address a new redirect now starts at go where it
 * goes: a chain is never published, so leaving them would drop them from the
 * site without a word. Returns how many moved. Run under the redirects' lock.
 */
export async function followOn(tx: Queries, redirect: Pick<Redirect, 'id' | 'from' | 'to'>): Promise<number> {
  const moved = await tx.query<{ id: string }>(
    `update redirects set to_path = $2 where to_path = $1 and id <> $3 and from_path <> $2 returning id`,
    [redirect.from, redirect.to, redirect.id],
  )
  return moved.length
}

/** Every redirect, by address. */
export async function listRedirects(db: Queries): Promise<Redirect[]> {
  return db.query<Redirect>(
    `select id, from_path as "from", to_path as "to", permanent, note, updated_at::text as "updatedAt"
       from redirects order by from_path`,
  )
}

/** The book as the database holds it now. */
export async function readAddressBook(db: Queries): Promise<AddressBook> {
  const [pages, posts, redirects] = await Promise.all([
    db.query<PageAddress>(
      `select p.slug, p.status,
              (select count(*)::int from blocks b where b.page_id = p.id and b.deleted_at is null and b.is_visible) as blocks
         from pages p where p.deleted_at is null`,
    ),
    db.query<{ slug: string }>(
      `select slug from posts where deleted_at is null and status = 'published' and published_at <= now()`,
    ),
    listRedirects(db),
  ])
  return addressBookOf(pages, posts.map((post) => post.slug), redirects)
}
