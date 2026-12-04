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
import { postSeo, postsOf, WRITING_SLUG } from '@/content/posts'
import { DEFAULT_LOCALE, hrefFor, PUBLISHED_LOCALES, readPath, SITE_SLUG } from '@/content/routing'
import { profileOf } from '@/lib/profile'
import type { Locale, Snapshot } from '@norav/content-schema'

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
}

// Node reads the snapshots as the build is made; only the browser loads them as chunks.
const baked = bakedSnapshots({ en: en as unknown as Snapshot, ru: ru as unknown as Snapshot })
const snapshot = baked.en
setCurrentSnapshots(baked)
addRussian()

/** An address no page can have, for the markup of 404.html. */
export const NOT_FOUND_PATH = '/__not-found__'

const url = (slug: string, locale: Locale) => `${SITE}${hrefFor(slug, locale)}`

/**
 * The addresses of a slug in the languages given, and the English one as the default.
 * None for a page in one language only: an alternate is a translation, not the page itself.
 */
function alternatesOf(slug: string, locales: readonly Locale[] = PUBLISHED_LOCALES): PrerenderRoute['alternates'] {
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

/** Every page and post that has an address of its own, in every language served, with what it says in the head. */
export function routes(): PrerenderRoute[] {
  return PUBLISHED_LOCALES.flatMap((locale) => {
    const copy = baked[locale]
    const pages = copy.pages
      // An empty page renders as not found. `site` is the chrome every page ends with,
      // not a page: nothing links to it, and vercel.json sends its address home.
      .filter((page) => page.blocks.length > 0 && page.slug !== SITE_SLUG)
      .map((page) => ({
        path: hrefFor(page.slug, locale),
        canonical: url(page.slug, locale),
        locale,
        alternates: alternatesOf(page.slug),
        ...resolveSeo(page, locale),
      }))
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
      }
    })
    return [...pages, ...posts]
  })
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
