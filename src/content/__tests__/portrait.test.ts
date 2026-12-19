import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { HERO_PHOTO_DEFAULT } from '@norav/content-schema/hero-photo'
import { imageSize } from '../../../scripts/image-sizes.mjs'
import { aboutPortrait } from '../portrait'

const PUBLIC = join(__dirname, '..', '..', '..', 'public')

describe('aboutPortrait', () => {
  it('gives the pair its copies at three widths, and the second photo beside the first', () => {
    const photo = aboutPortrait('/assets/img/portrait-normal-v1.webp')
    expect(photo.srcSet).toBe(
      '/assets/img/portrait-normal-v1.400w.webp 400w, /assets/img/portrait-normal-v1.640w.webp 640w, /assets/img/portrait-normal-v1.webp 1024w',
    )
    expect(photo.back?.src).toBe('/assets/img/portrait-matrix-v1.webp')
    expect(photo.back?.srcSet).toContain('/assets/img/portrait-matrix-v1.400w.webp 400w')
    expect(photo.back?.backdrop).toBe('/assets/img/portrait-matrix-backdrop-v1.webp')
  })

  it('is the default photo where Settings name none, with the widths its files really have', () => {
    for (const path of [undefined, '', HERO_PHOTO_DEFAULT]) expect(aboutPortrait(path).src).toBe(HERO_PHOTO_DEFAULT)
    const entries = aboutPortrait(undefined).srcSet?.split(', ') ?? []
    expect(entries).toHaveLength(2)
    for (const entry of entries) {
      const [path = '', width] = entry.split(' ')
      expect(`${imageSize(readFileSync(join(PUBLIC, path)))?.width}w`, path).toBe(width)
    }
  })

  it('draws another photo on its own, as the hero does', () => {
    expect(aboutPortrait('/assets/img/another.webp')).toEqual({ src: '/assets/img/another.webp' })
  })
})
