// =============================================================================
// Where a page's stylesheet comes from: inside its head, or as a file.
//
// vite.config.ts writes the site's stylesheet into the shell's head, and every page
// prerender.mjs writes from the shell keeps it there unless its first screen is a
// picture. check-prerender.mjs fails a page that does otherwise.
//
// A page whose largest first paint is text paints as soon as it has its styles. With
// a linked stylesheet, that paint waited on a second request that shared the network
// with the entry script and the snapshot, and when one of them arrived in the same
// moment, Lighthouse's estimate waited for its download too: 991–1031 ms on
// production against 915–920 ms when neither did. In the head, `/` reads 781 ms
// against 903 on the same machine (.tasks/done/home-lcp.md).
//
// A page whose largest first paint is a picture, `/about`'s photo, waits for the
// picture, and the picture is asked for once the page's markup names it. The
// stylesheet in the head makes the page 23 KB gzip, past what the first round trip
// carries, and Lighthouse read `/about` 150 ms slower, 3004 ms against 2853. Those
// pages link the file.
// =============================================================================

/** The page's module script: the stylesheet goes ahead of it, so its bytes arrive before the script is asked for. */
const MODULE_SCRIPT = /<script type="module"[^>]*>/

/** A boolean `disabled` attribute on a tag, with the character after it. */
const DISABLED = /\sdisabled([\s/>=])/

/** The site's stylesheet, as Vite links it. A kit section's sheet has a name of its own. */
const SITE_LINK = /<link rel="stylesheet"[^>]*href="\/assets\/index-[\w-]+\.css"[^>]*>/g

/** The style inlineStylesheet writes, with the space after it, ahead of the module script. */
const INLINED = /<style>[\s\S]*?<\/style>\n\s*(?=<script type="module")/

/** What React writes into the body for an `<img fetchPriority="high">`. */
const PICTURE_FIRST = /<link rel="preload" as="image"[^>]*fetchpriority="high"/i

/** The page's head, up to its closing tag. */
const headOf = (html) => html.slice(0, Math.max(html.indexOf('</head>'), 0))

/** Whether a tag carries the boolean `disabled`: a stylesheet link with it is neither fetched nor applied. */
export const isDisabled = (tag) => DISABLED.test(tag)

/** The site stylesheet links in a page's head. */
const siteLinks = (head) => head.match(SITE_LINK) ?? []

/**
 * The page with the stylesheet it links at `href` written into its head as a
 * `<style>`, ahead of its module script, and the link disabled.
 *
 * The link stays because a lazy chunk that imports the entry lists the entry's
 * stylesheet among what it needs first, and Vite's preload helper skips one the
 * document already links. With no link it would add one, and fetch the sheet after
 * all. A disabled stylesheet is neither fetched nor waited for.
 */
export function inlineStylesheet(html, href, css) {
  if (/<\/style/i.test(css)) throw new Error(`[inline-stylesheet] ${href} holds "</style", which would end its element early`)
  const link = `<link rel="stylesheet" crossorigin href="${href}">`
  const at = html.indexOf(link)
  if (at === -1) throw new Error(`[inline-stylesheet] the page doesn't link ${href}`)
  const disabled = `${html.slice(0, at)}${link.slice(0, -1)} disabled>${html.slice(at + link.length)}`
  const script = MODULE_SCRIPT.exec(headOf(disabled))
  if (!script) throw new Error('[inline-stylesheet] the page has no module script in its head')
  return `${disabled.slice(0, script.index)}<style>${css}</style>\n    ${disabled.slice(script.index)}`
}

/** The page as Vite built it: the style inlineStylesheet wrote taken out, and the link enabled. */
export function linkStylesheet(html) {
  const head = headOf(html)
  const style = INLINED.exec(head)
  const [link, ...others] = siteLinks(head)
  if (!style || !link || others.length > 0 || !isDisabled(link)) {
    throw new Error('[inline-stylesheet] the page carries no stylesheet to link')
  }
  const enabled = link.replace(DISABLED, '$1')
  const rest = head.slice(style.index + style[0].length).replace(link, () => enabled)
  return head.slice(0, style.index) + rest + html.slice(head.length)
}

/** Whether a page's first screen is a picture it asks for at high priority. */
export const leadsWithPicture = (markup) => PICTURE_FIRST.test(markup)

/**
 * Whether a page's head carries the site's stylesheet ahead of its module script,
 * and links it only disabled. A kit section's stylesheet, which comes with that
 * section's lazy chunk, is still a link, and is fine.
 */
export function carriesStylesheet(html) {
  const head = headOf(html)
  if (siteLinks(head).some((link) => !isDisabled(link))) return false
  const style = head.indexOf('<style>')
  const script = MODULE_SCRIPT.exec(head)
  return style !== -1 && (!script || style < script.index)
}

/** Whether a page's head links the site's stylesheet, enabled, and carries no copy of it. */
function linksStylesheet(html) {
  const head = headOf(html)
  const links = siteLinks(head)
  return links.length === 1 && !isDisabled(links[0]) && !head.includes('<style>')
}

/** Whether a page gets its stylesheet the way its first paint wants: linked if that is a picture, in the head if not. */
export function suitsFirstPaint(html) {
  const body = html.slice(headOf(html).length)
  return leadsWithPicture(body) ? linksStylesheet(html) : carriesStylesheet(html)
}
