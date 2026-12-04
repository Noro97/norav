import { mediaRefId } from './media-refs'

/** A file's size in pixels, as the media library measured it at upload. */
export interface PixelSize {
  width: number
  height: number
}

const CASE_STUDY = 'case_study'

/**
 * Gives each case-study figure whose image is a library file the size the library
 * measured, so the site can hold the figure's real frame before the file arrives.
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
  if (type !== CASE_STUDY || !Array.isArray(content.figures)) return content
  return { ...content, figures: content.figures.map((figure: unknown) => sized(figure, sizes)) }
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
