import { SOURCE_LOCALE, type Locale } from './locales'

/**
 * Addresses, for redirects and canonical links, with no zod: the site reads
 * these in the browser and the prerender, and importing them must not bring the
 * schemas with it.
 */

export interface FixedRedirect {
  /** As vercel.json writes it: a path, less the `{/}?` that takes a trailing slash too, or a pattern such as `/ru/lab/(.*)`. */
  from: string
  to: string
  permanent: boolean
}

/**
 * vercel.json's own redirects. They stay there and run before any file the
 * build writes, so a CMS redirect from one of these addresses would never be
 * reached: the CMS lists them read-only and refuses their addresses as a
 * "from". `vercel-redirects.test.ts` keeps this list equal to vercel.json's.
 */
export const FIXED_REDIRECTS: readonly FixedRedirect[] = [
  { from: '/cv', to: '/Norayr_Avetisyan_CV.pdf', permanent: false },
  { from: '/automation', to: '/', permanent: true },
  { from: '/experience', to: '/about', permanent: true },
  { from: '/skills', to: '/about', permanent: true },
  // The four demos, at their old addresses and their last: the owner removed them for good, and
  // the Lab took their place (migration 0088, version 75).
  { from: '/work/logistics', to: '/lab/', permanent: false },
  { from: '/work/ecommerce', to: '/lab/', permanent: false },
  { from: '/work/merch', to: '/lab/', permanent: false },
  { from: '/work/omnigrid', to: '/lab/', permanent: false },
  { from: '/demos/(.*)', to: '/lab/', permanent: false },
  { from: '/ru/demos/(.*)', to: '/lab/', permanent: false },
  { from: '/site', to: '/', permanent: false },
  { from: '/ru/lab', to: '/lab/', permanent: false },
  { from: '/ru/lab/(.*)', to: '/lab/', permanent: false },
  { from: '/lab/tactile-glitch', to: '/lab/', permanent: false },
  // Arcade's lobby holds what 2048 and bomber were (migration 0071, version 57).
  { from: '/lab/2048', to: '/lab/arcade', permanent: false },
  { from: '/lab/bomber', to: '/lab/arcade', permanent: false },
  // The owner removed these six for good (migration 0086, version 74).
  { from: '/lab/globe', to: '/lab/', permanent: false },
  { from: '/lab/axiom', to: '/lab/', permanent: false },
  { from: '/lab/avatar', to: '/lab/', permanent: false },
  { from: '/lab/organic-pattern', to: '/lab/', permanent: false },
  { from: '/lab/black-hole', to: '/lab/', permanent: false },
  { from: '/lab/cyber-city', to: '/lab/', permanent: false },
  // And these six (migration 0102, version 87).
  { from: '/lab/slow-query', to: '/lab/', permanent: false },
  { from: '/lab/lost-edits', to: '/lab/', permanent: false },
  { from: '/lab/hands-free', to: '/lab/', permanent: false },
  { from: '/lab/neon-masks', to: '/lab/', permanent: false },
  { from: '/lab/cellforge', to: '/lab/', permanent: false },
  { from: '/lab/voice-to-text', to: '/lab/', permanent: false },
]

/**
 * Whether one of vercel.json's own redirects answers an address, before any
 * file the build writes: `/ru/lab`, anything under `/ru/lab/`, or a retired
 * exhibit such as `/lab/tactile-glitch`. The build
 * gives such an address no page and the sitemap leaves it out.
 */
export function isRedirectedByServer(path: string): boolean {
  return FIXED_REDIRECTS.some(({ from }) => (from.endsWith('/(.*)') ? path.startsWith(from.slice(0, -4)) : path === from))
}

/**
 * First segments a redirect may not start from: the Lab, whose pages are
 * this site's but whose frame and files the Lab's deployment answers (D7);
 * the build's own folders; and the languages' prefixes, which a redirect gets
 * on its own (one in English is written in every language).
 */
const RESERVED = new Set(['lab', 'assets', 'og', 'covers', 'api', 'ru'])

/**
 * An address a "to" may point at, as a menu item may, without a page behind it
 * in the CMS: the Lab's, taken as given since its exhibits' frames and files
 * are the Lab deployment's, and vercel.json's own redirects.
 */
export function isServerPath(path: string): boolean {
  return path === '/lab' || path.startsWith('/lab/') || FIXED_REDIRECTS.some((fixed) => fixed.from === path)
}

/**
 * An address a redirect may start from: segments of letters, digits and
 * `_ ~ -`, so an old address with capitals or an underscore can still be
 * caught. No query or fragment (the server matches the path alone), no
 * trailing slash, and not the front page. No dot either: the build writes the
 * stub as a folder, and `/robots.txt` is a file.
 */
const FROM_PATH = /^\/[A-Za-z0-9_~-]+(?:\/[A-Za-z0-9_~-]+)*$/

/** The same address with a trailing slash or surrounding spaces dropped, so `/old/` and `/old` are one. */
export function tidyPath(value: string): string {
  const trimmed = value.trim()
  return trimmed.length > 1 ? trimmed.replace(/\/+$/, '') : trimmed
}

/** Why an address can't be a redirect's "from", or null when it can. */
export function fromPathProblem(path: string): string | null {
  if (!path.startsWith('/')) return 'Start with a slash, as in /old-page.'
  if (path === '/') return 'The front page can’t be redirected.'
  if (!FROM_PATH.test(path)) return 'Letters, digits and - _ ~ between slashes, with no dot, ? or #.'
  const head = path.split('/')[1] ?? ''
  if (RESERVED.has(head.toLowerCase())) {
    return head === 'ru'
      ? 'Write it without /ru: a redirect is made in every language.'
      : `/${head} belongs to the server, not to the site’s pages.`
  }
  if (FIXED_REDIRECTS.some((fixed) => fixed.from === path)) return 'vercel.json already redirects this address.'
  return null
}

const HTTPS = /^https:\/\/[^\\\s/]+(?:\/[^\\\s]*)?$/i

export function isHttpsAddress(value: string): boolean {
  return HTTPS.test(value)
}

/**
 * A path in a language: English as it is, another language under its prefix,
 * as the site's `hrefFor` writes a page's address.
 */
export function inLocale(path: string, locale: Locale): string {
  if (locale === SOURCE_LOCALE) return path
  return path === '/' ? `/${locale}` : `/${locale}${path}`
}
