import { describe, expect, it } from 'vitest'
import { deviceSlides } from '../deviceSlides'

const wide = { portrait: false }
const tall = { portrait: true }
const clip = { portrait: false, video: '/clip.mp4' }

describe('what a case study shows on the devices', () => {
  it('makes one slide of a desktop capture and the phone capture after it', () => {
    expect(deviceSlides([wide, tall, wide, tall])).toEqual({ slides: [{ desktop: 0, phone: 1 }, { desktop: 2, phone: 3 }], rest: [] })
  })

  it('gives a desktop capture with no phone capture a slide of its own', () => {
    expect(deviceSlides([wide, wide, tall])).toEqual({ slides: [{ desktop: 0 }, { desktop: 1, phone: 2 }], rest: [] })
  })

  it('leaves the clips, and a phone capture nothing leads, to the grid', () => {
    expect(deviceSlides([tall, wide, clip, tall])).toEqual({ slides: [{ desktop: 1 }], rest: [0, 2, 3] })
  })

  it('has no slides for no figures', () => {
    expect(deviceSlides([])).toEqual({ slides: [], rest: [] })
  })
})
