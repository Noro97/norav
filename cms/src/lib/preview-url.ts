import type { Locale } from '@norav/content-schema'
import { ROOT_SLUG } from './pages'
import { isServedIn } from './served-pages'

/**
 * A page's address on the site in a language: the source language has no
 * prefix (`/about`), every other its code (`/ru/about`, `/ru` for the home
 * page). `path` is the source language's, `''` for the home page. A page the
 * language doesn't carry, as the Lab's in Russian, has only its English address.
 */
export function localizedPath(path: string, locale: Locale, sourceLocale: Locale): string {
  if (locale === sourceLocale || !isServedIn(path.slice(1) || ROOT_SLUG, locale)) return path
  return `/${locale}${path}`
}

/** The address the panel frames: the page, in a language, with the key in the fragment. */
export function framedUrl(site: string, path: string, locale: Locale, sourceLocale: Locale, token: string): string {
  return `${site}${localizedPath(path, locale, sourceLocale)}/#preview=${encodeURIComponent(token)}`
}

/** A preview link the server made for the source language, moved to another. */
export function localizedPreviewUrl(url: string, locale: Locale, sourceLocale: Locale): string {
  const address = new URL(url)
  address.pathname = `${localizedPath(address.pathname.replace(/\/$/, ''), locale, sourceLocale)}/`
  return address.toString()
}
