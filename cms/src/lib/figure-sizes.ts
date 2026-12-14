import { mediaRefId } from './media-refs'

/** A file's size in pixels, as the media library measured it at upload. */
export interface PixelSize {
  width: number
  height: number
}

/** The list in each block type whose rows name a picture in `image`: a case study's figures, a work list's cards. */
const SIZED_LISTS: Readonly<Record<string, string>> = { case_study: 'figures', work_index: 'items' }

/**
 * Gives each case-study figure, and each work-list card, whose image is a library file
 * the size the library measured, so the site can hold its real frame before the file
 * arrives.
 *
 * It runs before references become URLs, while a figure still names its file by id.
 * The library is the only source. A size stored with a figure is dropped and, for a
 * library file the library measured, replaced: the file behind an id can be swapped,
 * and a figure can be switched to another file, after the size was written. A file
 * in the site's own folder gets none here; the site measures those itself.
 */
export function withFigureSizes(
  type: string,
  content: Record<string, unknown>,
  sizes: ReadonlyMap<string, PixelSize>,
): Record<string, unknown> {
  const list = Object.prototype.hasOwnProperty.call(SIZED_LISTS, type) ? SIZED_LISTS[type]! : undefined
  const rows = list ? content[list] : undefined
  if (!list || !Array.isArray(rows)) return content
  return { ...content, [list]: rows.map((row: unknown) => sized(row, sizes)) }
}

/**
 * The other way, for content copied back from a publication: the sizes publish
 * gave the rows go, since the next publish drops any stored size and asks the
 * library again.
 */
export function withoutFigureSizes(type: string, content: Record<string, unknown>): Record<string, unknown> {
  return withFigureSizes(type, content, new Map())
}

function sized(figure: unknown, sizes: ReadonlyMap<string, PixelSize>): unknown {
  if (!figure || typeof figure !== 'object') return figure
  const unsized = Object.fromEntries(
    Object.entries(figure).filter(([key]) => key !== 'width' && key !== 'height'),
  )
  const id = mediaRefId(unsized.image)
  const size = id ? sizes.get(id) : undefined
  return size ? { ...unsized, width: size.width, height: size.height } : unsized
}
