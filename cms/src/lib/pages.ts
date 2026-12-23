/**
 * What a page may be called, and therefore what a URL may be: the site maps the
 * path straight onto the slug.
 *
 * Segments of lowercase words joined by slashes — `work`, `work/merch`. No
 * leading or trailing slash, because the site adds neither; nothing that would
 * need escaping, because a slug that needs escaping is a slug nobody can type.
 */
export const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*(?:\/[a-z0-9]+(?:-[a-z0-9]+)*)*$/

/**
 * The page the site serves at its root. The site's own routing calls it this,
 * so the two must agree — renaming it here would not move the homepage, it
 * would leave the site without one.
 */
export const ROOT_SLUG = 'home'

/**
 * The page whose blocks render below every other one — the site's chrome.
 * Named here so the admin can say so rather than showing it as an ordinary
 * page nobody understands the purpose of.
 */
export const SITE_SLUG = 'site'

/**
 * A page the site can't do without: the one at its root, and the one under
 * every other. It stays published, at its own address, out of the Trash.
 */
export const isFixedPage = (slug: string): boolean => slug === ROOT_SLUG || slug === SITE_SLUG

/** The address a page has on the site. */
export function pagePath(slug: string): string {
  return slug === ROOT_SLUG ? '/' : `/${slug}`
}

/**
 * The address on the site that shows a page's draft: the page being edited, so
 * the reader isn't sent to the home page to find it. `site` has no address of
 * its own (the site sends /site home): it's the footer under every page, so it
 * opens on the home page. Anything that isn't a slug opens the home page too.
 */
export function previewPath(asked: unknown): string {
  const page = typeof asked === 'string' && SLUG.test(asked) ? asked : ROOT_SLUG
  return page === ROOT_SLUG || page === SITE_SLUG ? '' : `/${page}`
}
