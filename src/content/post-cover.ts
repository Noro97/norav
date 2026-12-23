/**
 * A post's cover, drawn from the post itself: one band per section, as long as the
 * section is against the longest, broken where an h3 starts. The slug seeds the
 * rhythm of the dashes, so the same post always gets the same picture and two
 * posts of the same shape still look like themselves.
 *
 * Only the build runs this (src/entry-server.tsx, then scripts/prerender.mjs writes
 * the file and draws the share card from it). The browser gets a path, never this
 * code: the entry has no room for it, and a computed picture needs no second copy.
 */
import { hashOf } from './hash'
import { COVER_HEIGHT, COVER_WIDTH } from './post-view'

export { COVER_HEIGHT, COVER_WIDTH }

/** A stretch of the body: the text before the first h2, or an h2 and what follows it. */
export interface CoverSection {
  /** Whether it opens with an h2. The text before the first heading doesn't. */
  heading: boolean
  words: number
  /** How many of its words come before each h3 inside it. */
  breaks: number[]
}

interface Shape {
  x: number
  width: number
}

export interface CoverBand {
  /** The band's extent: its length is its section's share of the longest. */
  x: number
  width: number
  y: number
  height: number
  dashes: (Shape & { opacity: number })[]
  /** The h2 that opens the band, in the margin, and each h3 inside it. */
  marks: Shape[]
}

export interface CoverPalette {
  ink: string
  accent: string
}

const DEFAULT_PALETTE: CoverPalette = { ink: '#F1EEE8', accent: '#FF6A4D' }

const MARGIN_X = 48
const MARGIN_Y = 40
const MARK_WIDTH = 28
const MARK_GAP = 14
const BAND_X = MARGIN_X + MARK_WIDTH + MARK_GAP
const BAND_SPAN = COVER_WIDTH - MARGIN_X - BAND_X
const MAX_BAND_HEIGHT = 14
const MIN_BAND_HEIGHT = 3
/** A dash runs from 0.4 to 2 of these, scaled with the band. */
const DASH_UNIT = 2.2
/** A dash's ink is one of three tones, from 0.42 up in steps of 0.16. */
const OPACITY_LOW = 0.42
const OPACITY_STEP = 0.16

const HEADING = /<h([23])\b[^>]*>[\s\S]*?<\/h\1\s*>/gi

const wordsIn = (html: string) =>
  html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&[#\w]+;/g, ' ')
    .split(/\s+/)
    .filter(Boolean).length

/** The body's sections, as the cover draws them. Sections with no words are left out. */
export function coverSections(bodyHtml: string): CoverSection[] {
  const sections: CoverSection[] = []
  let current: CoverSection = { heading: false, words: 0, breaks: [] }
  let from = 0
  const close = () => {
    if (current.words > 0) sections.push({ ...current, breaks: current.breaks.filter((at) => at > 0 && at < current.words) })
  }

  for (const match of bodyHtml.matchAll(HEADING)) {
    current = { ...current, words: current.words + wordsIn(bodyHtml.slice(from, match.index)) }
    from = match.index + match[0].length
    if (match[1] === '2') {
      close()
      current = { heading: true, words: 0, breaks: [] }
    } else {
      current = { ...current, breaks: [...current.breaks, current.words] }
    }
  }
  current = { ...current, words: current.words + wordsIn(bodyHtml.slice(from)) }
  close()
  return sections
}

/** mulberry32, seeded by the slug's hash: small, and the same numbers on every machine. */
function seeded(text: string): () => number {
  let state = hashOf(text) | 0
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state)
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296
  }
}

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value))

/** Fills [start, end) with dashes of seeded widths, the last one stretched to the end. */
function dashesIn(start: number, end: number, height: number, random: () => number): CoverBand['dashes'] {
  const gap = Math.max(2, height * 0.55)
  const shortest = height
  const dashes: CoverBand['dashes'] = []
  let x = start
  while (end - x >= shortest) {
    const wanted = height * DASH_UNIT * (0.4 + 1.6 * random())
    const opacity = Math.round((OPACITY_LOW + OPACITY_STEP * Math.floor(random() * 3)) * 100) / 100
    const width = end - (x + wanted) < shortest + gap ? end - x : wanted
    dashes.push({ x, width, opacity })
    x += width + gap
  }
  return dashes
}

function bandOf(section: CoverSection, index: number, longest: number, slot: number, random: () => number): CoverBand {
  const height = clamp(slot * 0.4, MIN_BAND_HEIGHT, MAX_BAND_HEIGHT)
  const y = MARGIN_Y + slot * index + (slot - height) / 2
  const width = Math.max((BAND_SPAN * section.words) / longest, height * 2)
  const breakGap = height * 3

  const breaks = section.breaks.map((at) => BAND_X + (width * at) / section.words)
  // Each run ends half a gap before the next break, or at the band's end.
  const runs = [...breaks, BAND_X + width + breakGap / 2].map((at, run, all) => ({
    start: run === 0 ? BAND_X : (all[run - 1] ?? BAND_X) + breakGap / 2,
    end: at - breakGap / 2,
  }))

  return {
    x: BAND_X,
    width,
    y,
    height,
    dashes: runs.flatMap(({ start, end }) => dashesIn(start, end, height, random)),
    marks: [
      ...(section.heading ? [{ x: MARGIN_X, width: MARK_WIDTH }] : []),
      ...breaks.map((at) => ({ x: at - height / 2, width: height })),
    ],
  }
}

/** Where every shape of the cover goes. Exported for tests. */
export function coverLayout(sections: CoverSection[], slug: string): { bands: CoverBand[] } {
  // A body with no words, only pictures say, is one band of the shortest length: a cover, never an empty box.
  const drawn = sections.length > 0 ? sections : [{ heading: false, words: 0, breaks: [] }]
  const random = seeded(slug)
  const longest = Math.max(1, ...drawn.map((section) => section.words))
  const slot = (COVER_HEIGHT - MARGIN_Y * 2) / drawn.length
  return { bands: drawn.map((section, index) => bandOf(section, index, longest, slot, random)) }
}

const COLOUR = /^#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i
const colour = (value: string, fallback: string) => (COLOUR.test(value) ? value : fallback)
const round = (value: number) => Math.round(value * 10) / 10

function rect(x: number, y: number, width: number, height: number, extra = '') {
  return `<rect x="${round(x)}" y="${round(y)}" width="${round(width)}" height="${round(height)}" rx="${round(height / 2)}"${extra}/>`
}

/** The cover as an SVG document. The same body and slug always give the same string. */
export function postCover({ bodyHtml, slug, palette = DEFAULT_PALETTE }: { bodyHtml: string; slug: string; palette?: CoverPalette }): string {
  const { bands } = coverLayout(coverSections(bodyHtml), slug)
  const ink = colour(palette.ink, DEFAULT_PALETTE.ink)
  const accent = colour(palette.accent, DEFAULT_PALETTE.accent)
  const open = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${COVER_WIDTH} ${COVER_HEIGHT}" width="${COVER_WIDTH}" height="${COVER_HEIGHT}">`

  const dashes = bands.flatMap((band) =>
    band.dashes.map((dash) => rect(dash.x, band.y, dash.width, band.height, ` fill-opacity="${dash.opacity}"`)),
  )
  const marks = bands.flatMap((band) => band.marks.map((mark) => rect(mark.x, band.y, mark.width, band.height)))
  return `${open}<g fill="${ink}">${dashes.join('')}</g><g fill="${accent}">${marks.join('')}</g></svg>`
}
