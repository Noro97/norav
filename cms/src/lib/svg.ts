/**
 * What the library needs to know about an uploaded SVG before storing it.
 *
 * An SVG is a document, not a picture: it can carry script, event handlers and
 * links out, and those run whenever the file is opened by its URL rather than
 * through an <img>. Stripping them would mean parsing XML well enough to trust
 * the result, which a regex cannot; refusing is safe with a regex, because the
 * worst a false match does is ask for a cleaner export. Illustration tools
 * never emit any of this, so a refusal points at a file worth a second look.
 *
 * An element can carry any prefix (`<x:script>`), so its own name is what counts.
 */
const ACTIVE_CONTENT: [RegExp, string][] = [
  [/<(?:[^\s<>/:]+:)?script[\s>/]/i, 'a <script> element'],
  [/<(?:[^\s<>/:]+:)?foreignObject[\s>/]/i, 'a <foreignObject> element'],
  [/\son[a-z]+\s*=/i, 'an event handler attribute'],
  [/<\?xml-stylesheet/i, 'a stylesheet instruction'],
  [/<!ENTITY/i, 'an XML entity declaration'],
  // Gives an element an attribute that is written nowhere on it.
  [/<!ATTLIST/i, 'a declaration of default attributes'],
  // What `#part` is read against: `javascript:…` makes a link inside the file run.
  [/\s[^\s<>=/:]+:base\s*=/i, 'a base address for its links'],
  // Another encoding can read the same bytes as other text than is checked here.
  [
    /<\?xml[^>]*\sencoding\s*=\s*["'](?!(?:utf-8|us-ascii|iso-8859-1|windows-1252)["'])/i,
    'a text encoding other than UTF-8',
  ],
]

const HTML_NAMESPACE = /http:\/\/www\.w3\.org\/1999\/xhtml/i
const LINK = /(?:href|src)\s*=\s*["']/gi
const ANIMATED_ATTRIBUTE = /attributeName\s*=\s*["']/gi
/** Enough of a value to tell where it points. */
const VALUE_START = 200

/** A link that stays in the file: empty, to one of its own parts, or an embedded raster image, common in exports. */
const INSIDE = /^(?:["']|#|data:image\/(?:png|jpe?g|webp|gif)[;,])/i

/** Numeric character references as the characters they stand for: `&#106;avascript:` is a link like any other. */
function readReferences(text: string): string {
  return text.replace(/&#(?:x([0-9a-f]+)|(\d+));?/gi, (reference, hex: string | undefined, decimal: string) => {
    const code = hex ? Number.parseInt(hex, 16) : Number(decimal)
    return code <= 0x10ffff ? String.fromCodePoint(code) : reference
  })
}

/** How each attribute `opening` finds begins, without the spaces and line breaks a URL is read without. */
function valuesAfter(opening: RegExp, text: string): string[] {
  return [...text.matchAll(opening)].map((match) => {
    const start = match.index + match[0].length
    return readReferences(text.slice(start, start + VALUE_START)).replace(/[\s\p{Cc}]+/gu, '')
  })
}

/** UTF-16, which a browser reads by its first bytes whatever the file says, has a zero byte in every `<`. */
const isUtf16 = (bytes: Buffer) => bytes.includes(0)

function activeContent(text: string): string | undefined {
  const named = ACTIVE_CONTENT.find(([pattern]) => pattern.test(text))
  if (named) return named[1]
  if (HTML_NAMESPACE.test(readReferences(text))) return 'HTML'
  if (valuesAfter(ANIMATED_ATTRIBUTE, text).some((value) => /^(?:[^"']*:)?href/i.test(value))) return 'an animated link'

  const out = valuesAfter(LINK, text).find((value) => !INSIDE.test(value))
  if (out === undefined) return undefined
  if (/^(?:javascript|data):/i.test(out)) return 'a javascript: or data: link'
  return /^(?:https?:)?\/\//i.test(out) ? 'a reference to another site' : 'a link out of the file'
}

export interface SvgInspection {
  /** Why the file is refused, in words an editor can act on. */
  problem?: string
  /** From width/height, or the viewBox when those are missing or relative. */
  width: number | null
  height: number | null
}

export function inspectSvg(bytes: Buffer): SvgInspection {
  const text = bytes.toString('utf8')
  const root = /<svg\b[^>]*>/i.exec(text)?.[0]
  if (!root) return { problem: 'That file does not contain an <svg> element.', width: null, height: null }

  const what = isUtf16(bytes) ? 'a text encoding other than UTF-8' : activeContent(text)
  if (what) {
    return {
      problem: `The SVG contains ${what}, which the library does not store. Export it again without scripts or external links.`,
      width: null,
      height: null,
    }
  }

  return { ...dimensions(root) }
}

/**
 * Width and height let the site reserve space, as they do for raster images.
 * Absolute numbers win; "100%" or "10em" say nothing about the drawing, so the
 * viewBox answers instead.
 */
function dimensions(root: string): { width: number | null; height: number | null } {
  const attribute = (name: string) => new RegExp(`\\s${name}\\s*=\\s*["']([^"']*)["']`, 'i').exec(root)?.[1]
  const absolute = (value: string | undefined) => {
    const match = value && /^\s*([\d.]+)\s*(px)?\s*$/.exec(value)
    const number = match ? Number(match[1]) : NaN
    return Number.isFinite(number) && number > 0 ? Math.round(number) : null
  }

  const width = absolute(attribute('width'))
  const height = absolute(attribute('height'))
  if (width && height) return { width, height }

  const [, , boxWidth = NaN, boxHeight = NaN] = attribute('viewBox')?.trim().split(/[\s,]+/).map(Number) ?? []
  if (boxWidth > 0 && boxHeight > 0) {
    return { width: Math.round(boxWidth), height: Math.round(boxHeight) }
  }
  return { width: null, height: null }
}
