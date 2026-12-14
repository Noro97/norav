import { SOURCE_LOCALE, type Locale } from './locales'

/**
 * Addresses, for redirects and canonical links, with no zod: the site reads
 * these in the browser and the prerender, and importing them must not bring the
 * schemas with it.
 */

export interface FixedRedirect {
  /** As vercel.json writes it: a path, or a pattern such as `/ru/lab/(.*)`. */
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
  { from: '/work/logistics', to: '/demos/nexusroute', permanent: true },
  { from: '/work/ecommerce', to: '/demos/filtergraph', permanent: true },
  { from: '/work/merch', to: '/demos/merchforge', permanent: true },
  { from: '/work/omnigrid', to: '/demos/omnigrid', permanent: true },
  { from: '/site', to: '/', permanent: false },
  { from: '/ru/lab', to: '/lab/', permanent: false },
  { from: '/ru/lab/(.*)', to: '/lab/', permanent: false },
]

/**
 * First segments the app never draws: the Lab, another project behind a
 * rewrite; the build's own folders; and the languages' prefixes, which a
 * redirect gets on its own (one in English is written in every language).
 */
const RESERVED = new Set(['lab', 'assets', 'og', 'covers', 'api', 'ru'])

/** Where the server answers rather than the app: a "to" may point here, as a menu item may. */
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
