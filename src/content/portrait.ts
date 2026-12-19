import { HERO_PHOTO_DEFAULT } from '@norav/content-schema/hero-photo'
import type { HeroPhoto } from '@/content/hero'

export interface PortraitPhoto extends HeroPhoto {
  /** The photo on the badge's back, when the portrait has one (owner, 2026-12-19). */
  back?: HeroPhoto & {
    /** What is behind him in that photo, as a mask: opaque there, clear where he stands. */
    backdrop: string
  }
}

const IMG = '/assets/img'
/** The badge's two photos, encoded from his 1024 px originals at three widths. */
const PAIR = { base: 'portrait-normal-v1', back: 'portrait-matrix-v1', backdrop: 'portrait-matrix-backdrop-v1' }
const copiesOf = (name: string): HeroPhoto => ({
  src: `${IMG}/${name}.webp`,
  srcSet: `${IMG}/${name}.400w.webp 400w, ${IMG}/${name}.640w.webp 640w, ${IMG}/${name}.webp 1024w`,
})

/** The default photo, and its copy 360 px wide for a phone. */
const DEFAULT_PHOTO: HeroPhoto = {
  src: HERO_PHOTO_DEFAULT,
  srcSet: '/assets/img/norayr-avetisyan.360w.webp 360w, /assets/img/norayr-avetisyan.webp 680w',
}

/**
 * About's portrait: the photo Settings name, with its copies, and the second photo, for the
 * badge's back, when it is the pair's. Another photo is drawn on its own, and no photo is the default.
 */
export function aboutPortrait(path: string | undefined): PortraitPhoto {
  const base = copiesOf(PAIR.base)
  if (!path || path === HERO_PHOTO_DEFAULT) return DEFAULT_PHOTO
  if (path !== base.src) return { src: path }
  return { ...base, back: { ...copiesOf(PAIR.back), backdrop: `${IMG}/${PAIR.backdrop}.webp` } }
}
