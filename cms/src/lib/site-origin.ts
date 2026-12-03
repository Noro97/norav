/**
 * The site's origins, read from SITE_ORIGIN: a comma-separated allowlist such
 * as `https://norav.dev,http://localhost:5173`.
 *
 * No framework imports, because `next.config.ts` reads it too: the admin's
 * browser code can't see SITE_ORIGIN, so the config hands it the canonical
 * entry at build time.
 */
export const DEFAULT_SITE_ORIGIN = 'https://norav.dev'

export function siteOrigins(raw: string | undefined): string[] {
  return (raw ?? '')
    .split(',')
    .map((origin) => origin.trim().replace(/\/$/, ''))
    .filter(Boolean)
}

/**
 * The first entry, the one links are meant to point at. Anything that builds a
 * URL needs exactly one origin, and handing it the whole list produces
 * `https://norav.dev,http://localhost:5173/...`, which resolves to nothing.
 */
export function canonicalSiteOrigin(raw: string | undefined, fallback = DEFAULT_SITE_ORIGIN): string {
  return siteOrigins(raw)[0] ?? fallback
}
