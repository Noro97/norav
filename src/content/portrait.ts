import { heroPhoto, type HeroPhoto } from '@/content/hero'

export interface PortraitPhoto extends HeroPhoto {
  /** The photo under the pointer, when the portrait has one (owner, 2026-12-16). */
  reveal?: HeroPhoto & {
    /** What is behind him in that photo, as a mask: opaque there, clear where he stands. */
    backdrop: string
  }
}

const IMG = '/assets/img'
/** The card's two photos, encoded from his 1024 px originals at three widths. */
const PAIR = { base: 'portrait-normal-v1', reveal: 'portrait-matrix-v1', backdrop: 'portrait-matrix-backdrop-v1' }
const copiesOf = (name: string): HeroPhoto => ({
  src: `${IMG}/${name}.webp`,
  srcSet: `${IMG}/${name}.400w.webp 400w, ${IMG}/${name}.640w.webp 640w, ${IMG}/${name}.webp 1024w`,
})

/**
 * About's portrait: the photo Settings name, with its copies, and the second photo the card
 * reveals when it is the pair's. Another photo is drawn on its own, as the hero draws it.
 */
export function aboutPortrait(path: string | undefined): PortraitPhoto {
  const base = copiesOf(PAIR.base)
  if (path !== base.src) return heroPhoto(path)
  return { ...base, reveal: { ...copiesOf(PAIR.reveal), backdrop: `${IMG}/${PAIR.backdrop}.webp` } }
}
