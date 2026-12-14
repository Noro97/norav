/**
 * How a search result and a link preview show a page: the words they would
 * use, cut where a search engine cuts them. A search engine cuts by width on
 * the screen, not by characters, so a title of wide letters loses more.
 */

/** The most each listing field stores (the pages route refuses more). */
export const TITLE_MAX = 70
export const DESCRIPTION_MAX = 200

/** A desktop result's title line, and its snippet's two lines, in pixels. */
export const TITLE_WIDTH = 600
export const DESCRIPTION_WIDTH = 920
export const TITLE_FONT = '20px Arial'
export const DESCRIPTION_FONT = '14px Arial'

const ELLIPSIS = ' ...'

/** The width a string takes on screen, in pixels. */
export type Measure = (text: string) => number

/**
 * The longest start of `text` that fits `width` with " ..." after it, cut at a
 * word where one is near. The whole text when it fits.
 */
export function fitToWidth(text: string, width: number, measure: Measure): { text: string; cut: boolean } {
  const whole = text.trim()
  if (measure(whole) <= width) return { text: whole, cut: false }
  let low = 0
  let high = whole.length
  while (low < high) {
    const middle = Math.ceil((low + high) / 2)
    if (measure(whole.slice(0, middle).trimEnd() + ELLIPSIS) <= width) low = middle
    else high = middle - 1
  }
  const fitted = whole.slice(0, low)
  const space = fitted.lastIndexOf(' ')
  // A word boundary in the last fifth: cutting there reads better than mid-word.
  const atWord = space > fitted.length * 0.8 ? fitted.slice(0, space) : fitted
  return { text: atWord.trimEnd() + ELLIPSIS, cut: true }
}

/**
 * Average glyph widths of Arial, as a share of the font size, for when there is
 * no canvas to measure with (a test, an old browser). Close enough to say
 * whether a title is cut; the canvas, when there is one, says where.
 */
const NARROW = /[ijlft.,:;'!|I ]/
const WIDE = /[mwMW@%]/
const CAPITAL = /[A-ZА-ЯЁ]/

export function estimateWidth(text: string, fontSize: number): number {
  let width = 0
  for (const char of text) {
    if (NARROW.test(char)) width += 0.28
    else if (WIDE.test(char)) width += 0.85
    else if (CAPITAL.test(char)) width += 0.67
    else width += 0.53
  }
  return width * fontSize
}

/**
 * A measure for `font` (e.g. "20px Arial"): the browser's canvas, or the
 * estimate. The font is set on every call, since one canvas serves every
 * measure and another may have set its own since.
 */
export function measureFor(font: string, canvas?: () => CanvasRenderingContext2D | null): Measure {
  const size = Number(/(\d+(?:\.\d+)?)px/.exec(font)?.[1] ?? 16)
  const context = canvas?.() ?? null
  if (!context) return (text) => estimateWidth(text, size)
  return (text) => {
    context.font = font
    return context.measureText(text).width
  }
}

/** What the site falls back to for a field left empty, nearest first. */
export interface ListingFallbacks {
  /** The page's first section's own words, in this language. */
  section?: string
  /** The site's own, from the profile. */
  site?: string
}

/** The words a field shows: its own, else the first section's, else the site's. */
export function shownText(own: string | undefined, fallbacks: ListingFallbacks): { text: string; from: 'own' | 'section' | 'site' } {
  if (own?.trim()) return { text: own.trim(), from: 'own' }
  if (fallbacks.section?.trim()) return { text: fallbacks.section.trim(), from: 'section' }
  return { text: fallbacks.site?.trim() ?? '', from: 'site' }
}

/** The address a result shows under its title: host, then the path as breadcrumbs. */
export function displayUrl(path: string, host = 'norav.dev'): string {
  const parts = path.split('/').filter(Boolean)
  return parts.length === 0 ? `https://${host}` : `https://${host} › ${parts.join(' › ')}`
}
