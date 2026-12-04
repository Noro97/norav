import IMAGE_SIZES from './image-sizes.json'

interface PixelSize {
  width: number
  height: number
}

interface SizedFigure {
  image: string
  portrait: boolean
  width?: number
  height?: number
}

export interface FigureFrame {
  /** The file's pixel size, when something knows it, for the image's own attributes. */
  width?: number
  height?: number
  /** The frame the figure holds before its file arrives. */
  aspectRatio: string
}

const isSide = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) > 0

// `auto` lets a file that turns out to differ keep its own ratio once it loads.
const LANDSCAPE = 'auto 16 / 9'
const PORTRAIT = 'auto 9 / 16'

/**
 * The frame a case-study figure holds from the first paint, so nothing below it
 * moves when the file arrives.
 *
 * A library file's size comes with the figure: publish copies it from the library.
 * A file in the site's own folder is found in `image-sizes.json`, which
 * `npm run images:sizes` writes. Anything else keeps the old guess: 16:9, or 9:16
 * for phone footage.
 */
export function figureFrame(
  figure: SizedFigure,
  sizes: Readonly<Record<string, PixelSize>> = IMAGE_SIZES,
): FigureFrame {
  const measured = Object.prototype.hasOwnProperty.call(sizes, figure.image) ? sizes[figure.image] : undefined
  // The site doesn't validate the snapshot again, and the numbers go into a style.
  const published = isSide(figure.width) && isSide(figure.height)
  const size = published ? { width: figure.width as number, height: figure.height as number } : measured
  if (!size) return { aspectRatio: figure.portrait ? PORTRAIT : LANDSCAPE }
  return { ...size, aspectRatio: `auto ${size.width} / ${size.height}` }
}
