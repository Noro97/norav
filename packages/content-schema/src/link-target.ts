/**
 * Where a link may lead and where a file may live, with no zod: the site reads
 * these in the browser (a rich text link is checked again as it is drawn), and
 * importing them must not bring the schemas with it.
 */

/**
 * A file in the site's own folder. One leading slash, not two: `//host/x` and `/\host/x` name a
 * host of their own, since a browser reads a backslash as a slash. And no whitespace or backslash
 * anywhere: a browser drops tabs and line breaks before it reads a URL, so `/<tab>/host/x` is `//host/x`.
 */
export const SITE_PATH = /^\/(?!\/)[^\\\s]*$/

const HTTPS_ADDRESS = /^https:\/\/[^\\\s]+$/i
const SECTION_ANCHOR = /^#[\w-]+$/

/**
 * A link an editor types: a path on this site, a section's `#anchor`, which the site turns into
 * the page that holds it, or an https address. Nothing that runs a script (`javascript:`,
 * `data:`) or names another host by a path. Empty means no link.
 */
export const isLinkTarget = (value: string): boolean =>
  value === '' || SITE_PATH.test(value) || SECTION_ANCHOR.test(value) || HTTPS_ADDRESS.test(value)

export const LINK_TARGET_MESSAGE = 'A path on this site such as /work, an anchor such as #faq, or an address starting with https://'
