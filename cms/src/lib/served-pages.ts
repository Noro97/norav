import { inLocale, isRedirectedByServer, SOURCE_LOCALE, type Locale } from '@norav/content-schema'
import { pagePath, SITE_SLUG } from './pages'

/**
 * Which pages a language's snapshot carries.
 *
 * vercel.json's own redirects run before any file the build writes, so a page
 * whose address in a translation is one of theirs is never drawn there: /ru/lab
 * and everything under it go to /lab/, because the Lab is English only. The
 * prerender, the sitemap and the not-found page's map skip those addresses
 * already. Leaving the pages out of that language's snapshot too keeps their
 * summaries out of its shell, which every page loads and `CONTENT_BUDGET` limits.
 *
 * English, the source, carries every page all the same: a version's English
 * snapshot is its list of the site's pages, which copying a version back,
 * publishing some pages and scheduled posts read. And `site` has no address
 * (vercel.json sends /site home) but is the footer under every page, so every
 * language carries it.
 */
export function isServedIn(slug: string, locale: Locale): boolean {
  if (locale === SOURCE_LOCALE || slug === SITE_SLUG) return true
  return !isRedirectedByServer(inLocale(pagePath(slug), locale))
}

/** The pages of `pages` that a language's snapshot carries, in their order. */
export function servedPages<T extends { slug: string }>(pages: readonly T[], locale: Locale): T[] {
  return pages.filter((page) => isServedIn(page.slug, locale))
}
