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

// A guess: `auto` lets a file that turns out to differ keep its own ratio once it loads.
const LANDSCAPE = 'auto 16 / 9'
const PORTRAIT = 'auto 9 / 16'

/**
 * The frame a case-study figure holds from the first paint, so nothing below it
 * moves when the file arrives.
 *
 * A library file's size comes with the figure: publish copies it from the library.
 * A file in the site's own folder is found in `image-sizes.json`, which
 * `npm run images:sizes` writes. Either is the file's own ratio, so the frame is set
 * to it with no `auto`: Chrome counts a lazy image as sized only when its CSS fixes
 * the ratio, and Tailwind's `height: auto` sets the `width` and `height` attributes
 * aside. Anything else keeps the old guess: 16:9, or 9:16 for phone footage.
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
  return { ...size, aspectRatio: `${size.width} / ${size.height}` }
}

/** A work card's picture: where it is, and its size when publish measured it. */
interface CardPicture {
  src: string
  width?: number
  height?: number
}

export interface CardFrame {
  width?: number
  height?: number
  /** The band's ratio, set before the file arrives and kept after. */
  aspectRatio: string
  /** How the file sits in the band: filling its own frame, or whole inside a band it doesn't match. */
  fit: 'cover' | 'contain'
}

/** The band a picture with no usable size keeps: a screenshot's usual shape. */
const CARD_BAND = '16 / 10'

/**
 * The band a work card's picture holds from the first paint (S28), sized as a figure is:
 * the size published with it, else the site's own file's. A wide picture sets the band to
 * its own ratio, with no `auto`, so the band can't change once the file loads. One nothing
 * measured, or an upright one, which at its own ratio would run a screen tall, keeps a
 * 16:10 band and sits whole inside it.
 */
export function cardFrame(
  picture: CardPicture,
  sizes: Readonly<Record<string, PixelSize>> = IMAGE_SIZES,
): CardFrame {
  const measured = Object.prototype.hasOwnProperty.call(sizes, picture.src) ? sizes[picture.src] : undefined
  const published = isSide(picture.width) && isSide(picture.height)
  const size = published ? { width: picture.width as number, height: picture.height as number } : measured
  if (!size) return { aspectRatio: CARD_BAND, fit: 'contain' }
  if (size.height > size.width) return { ...size, aspectRatio: CARD_BAND, fit: 'contain' }
  return { ...size, aspectRatio: `${size.width} / ${size.height}`, fit: 'cover' }
}

/** A narrower cut of a site file sits beside it as `name.<width>w.webp`. */
const CUT_WIDTHS = [800, 1440] as const

const sizeOf = (sizes: Readonly<Record<string, PixelSize>>, src: string): PixelSize | undefined =>
  Object.prototype.hasOwnProperty.call(sizes, src) ? sizes[src] : undefined

/**
 * A `srcset` for a work card's picture, when it is a site file with narrower cuts that
 * `npm run images:sizes` measured beside it. A phone then downloads the 800 px cut, about a
 * fifth of the capture: the home page's cards sit within Chrome's lazy-load distance of the
 * first screen, so their downloads start before the first paint and Lighthouse counts them
 * (2026-12-16). A library file, or a site file with no cuts, has none.
 */
export function cardSrcSet(src: string, sizes: Readonly<Record<string, PixelSize>> = IMAGE_SIZES): string | undefined {
  const full = src.endsWith('.webp') ? sizeOf(sizes, src) : undefined
  if (!full) return undefined
  const cuts = CUT_WIDTHS.flatMap((width) => {
    const file = src.replace(/\.webp$/, `.${width}w.webp`)
    const size = sizeOf(sizes, file)
    return size && size.width < full.width ? [`${file} ${size.width}w`] : []
  })
  return cuts.length > 0 ? [...cuts, `${src} ${full.width}w`].join(', ') : undefined
}
