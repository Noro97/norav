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

/** Where the site's dev server runs (`npm run dev` at the repository root). */
export const LOCAL_SITE_ORIGIN = 'http://localhost:5173'

const isLocalHost = (host: string) =>
  host === 'localhost' || host === '127.0.0.1' || host === '[::1]' || host.endsWith('.localhost')

/**
 * The site a preview link opens. Production previews the canonical site; any
 * other environment previews the first local origin in the allowlist, so a
 * laptop serving the site on another port is followed, and the dev server's
 * address when the list names none.
 */
export function previewSiteOrigin(raw: string | undefined, production: boolean): string {
  if (production) return canonicalSiteOrigin(raw)
  const local = siteOrigins(raw).find((origin) => {
    try {
      return isLocalHost(new URL(origin).hostname)
    } catch {
      return false
    }
  })
  return local ?? LOCAL_SITE_ORIGIN
}
