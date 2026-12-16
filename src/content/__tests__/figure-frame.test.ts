import { describe, expect, it } from 'vitest'
import { cardFrame, cardSrcSet, figureFrame } from '../figure-frame'

const still = { image: '/assets/x.webp', portrait: false }
const sizes = { '/assets/x.webp': { width: 1600, height: 1000 } }

describe('the frame a figure holds before its file arrives', () => {
  it('is the size published with the figure, as a library file carries it', () => {
    expect(figureFrame({ ...still, image: 'https://blob.example/x.webp', width: 1080, height: 1920 }, sizes)).toEqual({
      width: 1080,
      height: 1920,
      aspectRatio: '1080 / 1920',
    })
  })

  it('is the size of the site\'s own file, found by its path', () => {
    expect(figureFrame(still, sizes)).toEqual({ width: 1600, height: 1000, aspectRatio: '1600 / 1000' })
  })

  it('reads the committed sizes unless told otherwise', () => {
    expect(figureFrame({ image: '/assets/case-studies/norav/validation-v1.webp', portrait: false }).aspectRatio).toBe(
      '1600 / 1000',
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

describe("the band a work card's picture holds before its file arrives (S28)", () => {
  it('is the size published with the picture, at its own ratio, which never changes once the file loads', () => {
    expect(cardFrame({ src: 'https://blob.example/x.webp', width: 1600, height: 900 }, sizes)).toEqual({
      width: 1600,
      height: 900,
      aspectRatio: '1600 / 900',
      fit: 'cover',
    })
  })

  it("is the size of the site's own file, found by its path", () => {
    expect(cardFrame({ src: '/assets/x.webp' }, sizes)).toEqual({ width: 1600, height: 1000, aspectRatio: '1600 / 1000', fit: 'cover' })
  })

  it('reads the committed sizes unless told otherwise', () => {
    expect(cardFrame({ src: '/assets/case-studies/nova-prism/landing-v1.webp' })).toMatchObject({ width: 1600, height: 889 })
  })

  it('holds a 16:10 band for a file nothing measured, and fits the file inside it rather than crop the work', () => {
    expect(cardFrame({ src: '/assets/unmeasured.webp' }, sizes)).toEqual({ aspectRatio: '16 / 10', fit: 'contain' })
  })

  it('holds the same band for an upright picture, which at its own ratio would run a screen tall', () => {
    expect(cardFrame({ src: 'https://blob.example/phone.webp', width: 1080, height: 1920 }, sizes)).toEqual({
      width: 1080,
      height: 1920,
      aspectRatio: '16 / 10',
      fit: 'contain',
    })
  })

  it("doesn't take a property of every object for a measured file", () => {
    expect(cardFrame({ src: 'constructor' }, sizes)).toEqual({ aspectRatio: '16 / 10', fit: 'contain' })
  })
})

describe("a work card's narrower cuts (2026-12-16)", () => {
  const sizes = {
    '/assets/case-studies/a/shot-v1.webp': { width: 2880, height: 1800 },
    '/assets/case-studies/a/shot-v1.800w.webp': { width: 800, height: 500 },
    '/assets/case-studies/a/shot-v1.1440w.webp': { width: 1440, height: 900 },
    '/assets/case-studies/b/still-v1.webp': { width: 2880, height: 1800 },
    '/assets/case-studies/c/small-v1.webp': { width: 640, height: 400 },
    '/assets/case-studies/c/small-v1.800w.webp': { width: 800, height: 500 },
  }

  it('lists each measured cut, narrowest first, then the capture at its own width', () => {
    expect(cardSrcSet('/assets/case-studies/a/shot-v1.webp', sizes)).toBe(
      '/assets/case-studies/a/shot-v1.800w.webp 800w, /assets/case-studies/a/shot-v1.1440w.webp 1440w, /assets/case-studies/a/shot-v1.webp 2880w',
    )
  })

  it('has none for a file with no cuts, a library file, or a cut no narrower than the capture', () => {
    expect(cardSrcSet('/assets/case-studies/b/still-v1.webp', sizes)).toBeUndefined()
    expect(cardSrcSet('https://store.test/shot.webp', sizes)).toBeUndefined()
    expect(cardSrcSet('/assets/case-studies/c/small-v1.webp', sizes)).toBeUndefined()
  })

  it('reads the committed sizes, where every card picture of the home page has its cuts', () => {
    for (const card of ['yerkir/estate-desktop-v1', 'nova-prism/trading-desktop-v2', 'norav/editor-desktop-v1', 'yerevan-hood/night-desktop-v1']) {
      expect(cardSrcSet(`/assets/case-studies/${card}.webp`)).toContain(`${card}.800w.webp 800w`)
    }
  })
})
