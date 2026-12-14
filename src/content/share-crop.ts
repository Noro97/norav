import type { Locale } from '@norav/content-schema'
import { focusOf } from './focus'
import { hashOf } from './hash'
import { DEFAULT_LOCALE } from './routing'

/** The focal point a crop around the middle already is: a card cut that way would only be a copy. */
const CENTRE = '50% 50%'

/** A share image cut around its focal point at build time (scripts/prerender.mjs). */
export interface ShareCrop {
  /** The page's own image, as the CMS published it. */
  image: string
  focus: string
  /** Where the build writes the 1200×630 cut. The name carries a hash of image and focus, so a new focal point is a new address an unfurler hasn't cached. */
  path: string
  /** What og:image says once the cut is drawn. */
  url: string
}

/**
 * The crop a page's own share image gets, if any. A link preview crops an image to 1200×630
 * around its middle; a page whose image has a focal point other than the middle gets a cut
 * drawn round that point instead. No image, no focal point, a malformed one (the site doesn't
 * validate the snapshot again) or the middle itself leaves the image as it is.
 */
export function shareCropOf(page: { site: string; slug: string; locale: Locale; image: string | undefined; focus: unknown }): ShareCrop | undefined {
  const focus = focusOf(page.focus)
  if (!page.image || !focus || focus === CENTRE) return undefined
  const hash = hashOf(`${page.image}\n${focus}`).toString(16).padStart(8, '0')
  const folder = page.locale === DEFAULT_LOCALE ? '/og' : `/og/${page.locale}`
  const path = `${folder}/${page.slug}.crop-${hash}.png`
  return { image: page.image, focus, path, url: `${page.site}${path}` }
}
