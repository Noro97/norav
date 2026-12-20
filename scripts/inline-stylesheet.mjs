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
// The page carries only the rules its own markup can use (trimStylesheet): by December
// about half of the stylesheet belonged to other pages, and on CI's slower machines it put
// `/ru/` at its 900 ms. The whole file comes beside the entry at low priority, and
// src/lib/page-styles.ts turns it on before the app starts.
//
// A page whose largest first paint is a picture, `/about`'s photo, waits for the
// picture, and the picture is asked for once the page's markup names it. The
// stylesheet in the head makes the page 23 KB gzip, past what the first round trip
// carries, and Lighthouse read `/about` 150 ms slower, 3004 ms against 2853. Those
// pages link the file.
// =============================================================================
import postcss from 'postcss'

/** The page's module script: the stylesheet goes ahead of it, so its bytes arrive before the script is asked for. */
const MODULE_SCRIPT = /<script type="module"[^>]*>/

/** A boolean `disabled` attribute on a tag, with the character after it. */
const DISABLED = /\sdisabled([\s/>=])/

/** The site's stylesheet, as Vite links it. A lazy chunk's sheet has a name of its own. */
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

/** A class in a selector, escapes and all: Tailwind writes `2xl:p-4` as `.\32xl\:p-4`. */
const CLASS = /\.((?:\\[\da-f]{1,6}\s?|\\.|[\w-])+)/gi

const unescape = (name) =>
  name.replace(/\\([\da-f]{1,6})\s?|\\(.)/gi, (_, hex, char) => (hex ? String.fromCodePoint(parseInt(hex, 16)) : char))

/** The innermost brackets of a selector. An escaped one is part of a class's name, as in `mt-[clamp(…)]`. */
const BRACKETS = /(?<!\\)\((?:\\.|[^()\\])*\)/g

/** A selector without what it holds in brackets: a class there may be one the element does without, as in `:not(.open)`. */
function outsideBrackets(selector) {
  const without = selector.replace(BRACKETS, '')
  return without === selector ? selector : outsideBrackets(without)
}

const decode = (text) =>
  text.replace(/&(?:amp|lt|gt|quot|#39|#x27);/g, (entity) => ({ '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"' })[entity] ?? "'")

/** Every class the page's markup names. */
const classesOf = (html) => new Set([...html.matchAll(/\sclass="([^"]*)"/g)].flatMap(([, names]) => decode(names).split(/\s+/)))

const inKeyframes = (rule) => rule.parent?.type === 'atrule' && /keyframes$/i.test(rule.parent.name)

/** The stylesheet without the rules that need a class `classes` doesn't have. Whatever else a rule asks for, it stays. */
export function rulesFor(css, classes) {
  const root = postcss.parse(css)
  const matches = (selector) =>
    [...outsideBrackets(selector).matchAll(CLASS)].every(([, name]) => classes.has(unescape(name)))
  root.walkRules((rule) => {
    if (inKeyframes(rule)) return
    const kept = rule.selectors.filter(matches)
    if (kept.length === 0) rule.remove()
    else if (kept.length < rule.selectors.length) rule.selectors = kept
  })
  // Innermost first, so a block holding only an emptied one goes too.
  const blocks = []
  root.walkAtRules((rule) => {
    if (rule.nodes) blocks.unshift(rule)
  })
  for (const block of blocks) if (block.nodes.length === 0) block.remove()
  return root.toString()
}

/**
 * The page with only the rules its markup can use in its head, and the whole
 * stylesheet asked for beside the entry. Low priority keeps it out of the first
 * paint's way; src/lib/page-styles.ts enables the link before the app starts.
 */
export function trimStylesheet(html) {
  const head = headOf(html)
  const style = INLINED.exec(head)
  const [link] = siteLinks(head)
  if (!style || !link) throw new Error('[inline-stylesheet] the page carries no stylesheet to trim')
  const css = style[0].slice(style[0].indexOf('>') + 1, style[0].lastIndexOf('</style>'))
  const ask = link.replace(DISABLED, '$1').replace('rel="stylesheet"', 'rel="preload" as="style" fetchpriority="low"')
  const trimmed = head
    .replace(style[0], () => style[0].replace(css, () => rulesFor(css, classesOf(html))))
    .replace(link, () => `${link}\n    ${ask}`)
  return trimmed + html.slice(head.length)
}

/** Whether a page's first screen is a picture it asks for at high priority. */
export const leadsWithPicture = (markup) => PICTURE_FIRST.test(markup)

/**
 * Whether a page's head carries the site's stylesheet ahead of its module script,
 * and links it only disabled. A lazy chunk's stylesheet, such as the not-found
 * page's map, is still a link, and is fine.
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

/** Whether a page's head asks for the whole stylesheet beside the entry, at low priority. */
const asksForStylesheet = (html) => /<link rel="preload" as="style" fetchpriority="low"[^>]*href="\/assets\/index-[\w-]+\.css"/.test(headOf(html))

/**
 * Whether a page gets its stylesheet the way its first paint wants: linked if that is a
 * picture, and if not, its own rules in the head and the whole file after them.
 */
export function suitsFirstPaint(html) {
  const body = html.slice(headOf(html).length)
  return leadsWithPicture(body) ? linksStylesheet(html) : carriesStylesheet(html) && asksForStylesheet(html)
}
