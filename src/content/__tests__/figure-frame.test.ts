import { describe, expect, it } from 'vitest'
import { figureFrame } from '../figure-frame'

const still = { image: '/assets/x.webp', portrait: false }
const sizes = { '/assets/x.webp': { width: 1600, height: 1000 } }

describe('the frame a figure holds before its file arrives', () => {
  it('is the size published with the figure, as a library file carries it', () => {
    expect(figureFrame({ ...still, image: 'https://blob.example/x.webp', width: 1080, height: 1920 }, sizes)).toEqual({
      width: 1080,
      height: 1920,
      aspectRatio: 'auto 1080 / 1920',
    })
  })

  it('is the size of the site\'s own file, found by its path', () => {
    expect(figureFrame(still, sizes)).toEqual({ width: 1600, height: 1000, aspectRatio: 'auto 1600 / 1000' })
  })

  it('reads the committed sizes unless told otherwise', () => {
    expect(figureFrame({ image: '/assets/case-studies/norav/validation-v1.webp', portrait: false }).aspectRatio).toBe(
      'auto 1600 / 1000',
    )
  })

  it('stays 16:9, or 9:16 for phone footage, when nothing knows the size', () => {
    expect(figureFrame({ image: '/unknown.webp', portrait: false }, sizes)).toEqual({ aspectRatio: 'auto 16 / 9' })
    expect(figureFrame({ image: '/unknown.webp', portrait: true }, sizes)).toEqual({ aspectRatio: 'auto 9 / 16' })
  })

  it('finds only the sizes it was given, not what every object inherits', () => {
    expect(figureFrame({ image: 'constructor', portrait: false }, sizes)).toEqual({ aspectRatio: 'auto 16 / 9' })
  })

  it('takes only whole numbers for a size, so nothing else reaches the style it writes', () => {
    const forged = { image: '/unknown.webp', portrait: false, width: '1;color:red' as unknown as number, height: 900 }
    expect(figureFrame(forged, sizes)).toEqual({ aspectRatio: 'auto 16 / 9' })
    expect(figureFrame({ image: '/unknown.webp', portrait: false, width: 1600.5, height: 900 }, sizes)).toEqual({
      aspectRatio: 'auto 16 / 9',
    })
  })

  it('takes half a size for no size at all', () => {
    expect(figureFrame({ image: '/unknown.webp', portrait: false, width: 1600 }, sizes)).toEqual({
      aspectRatio: 'auto 16 / 9',
    })
  })
})
