import { describe, expect, it } from 'vitest'
import { aboutPortrait } from '../portrait'

describe('aboutPortrait', () => {
  it('gives the pair its copies at three widths, and the second photo beside the first', () => {
    const photo = aboutPortrait('/assets/img/portrait-normal-v1.webp')
    expect(photo.srcSet).toBe(
      '/assets/img/portrait-normal-v1.400w.webp 400w, /assets/img/portrait-normal-v1.640w.webp 640w, /assets/img/portrait-normal-v1.webp 1024w',
    )
    expect(photo.reveal?.src).toBe('/assets/img/portrait-matrix-v1.webp')
    expect(photo.reveal?.srcSet).toContain('/assets/img/portrait-matrix-v1.400w.webp 400w')
    expect(photo.reveal?.backdrop).toBe('/assets/img/portrait-matrix-backdrop-v1.webp')
  })

  it('draws another photo on its own, as the hero does', () => {
    expect(aboutPortrait('/assets/img/another.webp')).toEqual({ src: '/assets/img/another.webp' })
  })
})
