import { StrictMode } from 'react'
import { prerenderToNodeStream } from 'react-dom/static'
import { StaticRouter } from 'react-router'
import i18n from './i18n'
import { addRussian } from './i18n/russian'
import { LAZY_NAMESPACES, loadNamespaces } from './i18n/lazy-namespaces'
import App from './App'
import { bakedSnapshots } from '@/content'
import { setCurrentSnapshots } from '@/content/current'
import en from '@/content/snapshot.en.json'
import ru from '@/content/snapshot.ru.json'
import { ContentProvider } from '@/content/ContentProvider'
import { resolveSeo, SITE, type ResolvedSeo } from '@/content/PageHead'
import { shareCropOf, type ShareCrop } from '@/content/share-crop'
import { postCoverOf, postSeo } from '@/content/post-view'
import { postsOf, WRITING_SLUG, type Post } from '@/content/posts'
import { postCover } from '@/content/post-cover'
import { DEFAULT_LOCALE, hrefFor, PUBLISHED_LOCALES, readPath, SITE_SLUG } from '@/content/routing'
import { profileOf } from '@/lib/profile'
import { setServerTokens } from '@/content/theme'
import type { Locale, Snapshot, SnapshotPage } from '@norav/content-schema'
import { isRedirectedByServer } from '@norav/content-schema/redirects'

/**
 * What `scripts/prerender.mjs` needs from the site, built by Vite for Node. It renders
 * the same App the browser hydrates, from the snapshots baked into this build.
 */
export interface PrerenderRoute extends ResolvedSeo {
  path: string
  canonical: string
  locale: Locale
  /** The same page in every language it's written in, for hreflang. Empty for a page with no translation. */
  alternates: { hreflang: string; href: string }[]
  /** Asks search engines to leave the page out of their results. */
  noindex?: boolean
  /** A post's drawn cover, which prerender.mjs writes at `src` and puts on its share card. */
  cover?: { src: string; svg: string }
  /** The page whose own chunk of the copy the route preloads beside its language's shell. A post has none: its copy is in the shell. */
  page?: string
  /** A page's own image cut round its focal point: the build draws it and points og:image there. */
  crop?: ShareCrop
}

// Node reads the snapshots as the build is made; only the browser loads them as chunks.
const baked = bakedSnapshots({ en: en as unknown as Snapshot, ru: ru as unknown as Snapshot })
const snapshot = baked.en
setCurrentSnapshots(baked)
addRussian()

export { NOT_FOUND_PATH } from '@/content/routing'

const url = (slug: string, locale: Locale) => `${SITE}${hrefFor(slug, locale)}`

/**
 * The addresses of a slug in the languages given, and the English one as the default.
 * None for a page in one language only: an alternate is a translation, not the page itself,
 * and an address vercel.json redirects (`/ru/lab`) is no translation of anything.
 */
function alternatesOf(slug: string, written: readonly Locale[] = PUBLISHED_LOCALES): PrerenderRoute['alternates'] {
  const locales = written.filter((locale) => !isRedirectedByServer(hrefFor(slug, locale)))
  if (locales.length < 2) return []
  return [
    ...locales.map((locale) => ({ hreflang: locale, href: url(slug, locale) })),
    { hreflang: 'x-default', href: url(slug, DEFAULT_LOCALE) },
  ]
}

/** The languages a post is written in: those whose copy is its own, not English standing in. */
function postLanguages(slug: string): Locale[] {
  return PUBLISHED_LOCALES.filter((locale) => postsOf(baked[locale]).find((post) => post.slug === slug)?.lang === locale)
}

/** The cover the build draws for a post with no image of its own, in the published palette. */
function drawnCover(post: Post): Pick<PrerenderRoute, 'cover'> {
  const { src, width } = postCoverOf(post)
  if (!width) return {}
  const tokens = themeTokens()
  const palette = { ink: tokens['--color-ink'] ?? '#F1EEE8', accent: tokens['--color-crimson-500'] ?? '#FF6A4D' }
  return { cover: { src, svg: postCover({ bodyHtml: post.bodyHtml, slug: post.slug, palette }) } }
}

/** A page's own canonical, already in its language: a site path becomes an address on the site, an https one stays as it is. */
const canonicalOf = (written: string) => (written.startsWith('/') ? `${SITE}${written}` : written)

/**
 * Where a page says search should count it, and so what it says of its translations. A page
 * counted as another address is not a translation of it, so it names no alternates: an
 * alternate must be a canonical page.
 */
function indexingOf(page: SnapshotPage, locale: Locale): Pick<PrerenderRoute, 'canonical' | 'alternates' | 'noindex'> {
  const noindex = page.noindex ? { noindex: true } : {}
  if (page.canonical) return { canonical: canonicalOf(page.canonical), alternates: [], ...noindex }
  return { canonical: url(page.slug, locale), alternates: alternatesOf(page.slug), ...noindex }
}

/**
 * A page's own share image cut round its focal point (src/content/share-crop.ts). Worked out
 * here rather than in resolveSeo: only the build draws the cut, so the browser never needs it.
 */
export function cropOf(page: SnapshotPage, locale: Locale, seo: ResolvedSeo): Pick<PrerenderRoute, 'crop'> {
  const written = page.seo as Record<string, { ogImageFocus?: unknown } | undefined>
  const focus = (written[locale] ?? written[DEFAULT_LOCALE])?.ogImageFocus
  // A drawn card is the build's own picture, not the page's image.
  const crop = seo.card ? undefined : shareCropOf({ site: SITE, slug: page.slug, locale, image: seo.image, focus })
  return crop ? { crop } : {}
}

/** Every page and post that has an address of its own, in every language served, with what it says in the head. */
export function routes(): PrerenderRoute[] {
  return PUBLISHED_LOCALES.flatMap((locale) => {
    const copy = baked[locale]
    const pages = copy.pages
      // An empty page renders as not found. `site` is the chrome every page ends with,
      // not a page: nothing links to it, and vercel.json sends its address home. Nor does
      // a page whose address vercel.json redirects get a file. The CMS now leaves the Lab's
      // pages out of the Russian snapshot (`cms/src/lib/served-pages.ts`); this keeps a snapshot published
      // before that from writing /ru/lab, which goes to /lab/.
      .filter((page) => page.blocks.length > 0 && page.slug !== SITE_SLUG && !isRedirectedByServer(hrefFor(page.slug, locale)))
      .map((page) => {
        const seo = resolveSeo(page, locale)
        return { path: hrefFor(page.slug, locale), page: page.slug, locale, ...indexingOf(page, locale), ...seo, ...cropOf(page, locale, seo) }
      })
    const posts = postsOf(copy).map((post) => {
      const slug = `${WRITING_SLUG}/${post.slug}`
      // A post not yet written in this language shows its English copy here. It points
      // search at the English address, and claims no translation.
      const translated = post.lang === locale
      return {
        path: hrefFor(slug, locale),
        canonical: url(slug, post.lang),
        locale,
        alternates: translated ? alternatesOf(slug, postLanguages(post.slug)) : [],
        ...postSeo(post, profileOf(copy.settings).name, SITE),
        ...drawnCover(post),
      }
    })
    return [...pages, ...posts]
  })
}

/** An old address that sends its reader on, as the CMS published it in a language. */
export interface PrerenderRedirect {
  from: string
  to: string
  permanent: boolean
  locale: Locale
}

/**
 * The CMS's redirects in every language served, minus any whose address is a page's: a page
 * is never replaced by a stub. Both ends are already in their language.
 */
export function redirects(): PrerenderRedirect[] {
  const taken = new Set(routes().map((route) => route.path))
  return PUBLISHED_LOCALES.flatMap((locale) =>
    (baked[locale].redirects ?? []).filter((redirect) => !taken.has(redirect.from)).map((redirect) => ({ ...redirect, locale })),
  )
}

/** The name on every share card, from the profile (facts.md). */
export function profileName(): string {
  return profileOf(snapshot.settings).name
}

/** The published palette, so the first paint already has it. Only colour tokens, as in applyTheme. */
export function themeTokens(): Record<string, string> {
  const theme = snapshot.settings.theme as { tokens?: Record<string, string> } | undefined
  return Object.fromEntries(Object.entries(theme?.tokens ?? {}).filter(([name]) => name.startsWith('--color-')))
}

export async function renderRoute(path: string): Promise<string> {
  const { locale } = readPath(path)
  setServerTokens(themeTokens())
  // The browser sets the language before it hydrates (main.tsx); the server does it per page.
  // A section loads its strings only the first time it's placed, and this process renders
  // every language in turn, so each page's strings are loaded here rather than left to it.
  await Promise.all([i18n.changeLanguage(locale), loadNamespaces(LAZY_NAMESPACES, locale)])
  const { prelude } = await prerenderToNodeStream(
    <StrictMode>
      <StaticRouter location={path}>
        <ContentProvider baked={baked}>
          <App />
        </ContentProvider>
      </StaticRouter>
    </StrictMode>,
    // By default React writes a large section as its fallback, with the content after it
    // and a script to swap them. That shows a spinner first and shifts the page.
    { progressiveChunkSize: Number.MAX_SAFE_INTEGER },
  )
  const chunks: Buffer[] = []
  for await (const chunk of prelude) chunks.push(Buffer.from(chunk as Uint8Array))
  return Buffer.concat(chunks).toString('utf8')
}
