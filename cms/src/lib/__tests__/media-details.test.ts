import { describe, expect, it } from 'vitest'
import { altGaps, placeOf, type DescribedFile } from '../media-alt'
import { focusPosition, keepMediaDetails, withMediaDetails, type FileDetails, type FileUse } from '../media-details'
import { downloadName } from '../media-download'
import { normalizeTag, TAG } from '../media-tags'
import type { MediaUse } from '../publish'

const PHOTO = '0b8f6a52-0000-4000-8000-000000000001'
const CLIP = '0b8f6a52-0000-4000-8000-000000000002'
const STILL = '0b8f6a52-0000-4000-8000-000000000003'
const PLAIN = '0b8f6a52-0000-4000-8000-000000000004'
const MAP = '0b8f6a52-0000-4000-8000-000000000005'

const files = new Map<string, FileDetails>([
  [PHOTO, { mime: 'image/jpeg', focal: { x: 0.25, y: 0.804 }, posterId: null, alt: {} }],
  [CLIP, { mime: 'video/mp4', focal: null, posterId: STILL, alt: {} }],
  [STILL, { mime: 'image/png', focal: { x: 0.5, y: 0.1 }, posterId: null, alt: {} }],
  [PLAIN, { mime: 'image/webp', focal: null, posterId: null, alt: {} }],
  [MAP, { mime: 'image/webp', focal: null, posterId: null, alt: { en: 'The route map', ru: ' Карта маршрутов ' } }],
])
const inRussian = () => 'ru'

describe('focusPosition', () => {
  it('is whole percents from the top left, held inside the picture', () => {
    expect(focusPosition({ x: 0.25, y: 0.804 })).toBe('25% 80%')
    expect(focusPosition({ x: 1.2, y: -0.1 })).toBe('100% 0%')
  })
})

describe('withMediaDetails', () => {
  it('adds a focus beside an image that has a focal point, and nothing beside one that has none', () => {
    const value = { image: `media:${PHOTO}`, cards: [{ cover: `media:${PLAIN}` }] }
    expect(withMediaDetails(value, files)).toEqual({
      image: `media:${PHOTO}`,
      imageFocus: '25% 80%',
      cards: [{ cover: `media:${PLAIN}` }],
    })
  })

  it('leaves a focus the content set for itself', () => {
    expect(withMediaDetails({ image: `media:${PHOTO}`, imageFocus: 'left top' }, files)).toEqual({
      image: `media:${PHOTO}`,
      imageFocus: 'left top',
    })
  })

  it("fills a video's empty poster from the library, focus included, and keeps one the content chose", () => {
    expect(withMediaDetails({ video: `media:${CLIP}`, poster: '' }, files)).toEqual({
      video: `media:${CLIP}`,
      poster: `media:${STILL}`,
      posterFocus: '50% 10%',
    })
    expect(withMediaDetails({ video: `media:${CLIP}`, poster: '/own.png' }, files)).toEqual({
      video: `media:${CLIP}`,
      poster: '/own.png',
    })
    // No empty key to fill: nothing is invented.
    expect(withMediaDetails({ video: `media:${CLIP}` }, files)).toEqual({ video: `media:${CLIP}` })
  })

  it('leaves content whose files have no focal point, poster or alt text byte for byte as it was', () => {
    const value = { title: 'Gaze', items: [{ image: '/assets/a.webp' }, { image: `media:${PLAIN}`, caption: '' }] }
    expect(JSON.stringify(withMediaDetails(value, files, undefined, inRussian))).toBe(JSON.stringify(value))
  })

  it("gives a picture with no words of its own the library's, in the place's locale", () => {
    expect(withMediaDetails({ ogImage: `media:${MAP}` }, files, undefined, inRussian)).toEqual({
      ogImage: `media:${MAP}`,
      ogImageAlt: 'Карта маршрутов',
    })
  })

  it('keeps the words the content has, an empty decorative alt included, and fills nothing without a locale', () => {
    expect(withMediaDetails({ image: `media:${MAP}`, imageAlt: '' }, files, undefined, inRussian)).toEqual({
      image: `media:${MAP}`,
      imageAlt: '',
    })
    expect(withMediaDetails({ image: `media:${MAP}`, alt: 'Ours' }, files, undefined, inRussian)).toEqual({
      image: `media:${MAP}`,
      alt: 'Ours',
    })
    expect(withMediaDetails({ image: `media:${MAP}` }, files)).toEqual({ image: `media:${MAP}` })
  })

  it("counts the library's words as describing the picture once they are filled in", () => {
    const uses: FileUse[] = []
    withMediaDetails({ a: { image: `media:${MAP}` }, b: { image: `media:${PLAIN}` } }, files, (use) => uses.push(use), inRussian)
    expect(uses).toEqual([
      { id: MAP, path: 'a.image', described: true },
      { id: PLAIN, path: 'b.image', described: false },
    ])
  })

  it('tells of every reference, where it is, and whether the content gives it words', () => {
    const uses: FileUse[] = []
    withMediaDetails(
      { image: `media:${PHOTO}`, imageAlt: '', figures: [{ image: `media:${PLAIN}` }, { image: `media:${PLAIN}`, alt: 'Chart' }] },
      files,
      (use) => uses.push(use),
    )
    expect(uses).toEqual([
      { id: PLAIN, path: 'figures.0.image', described: false },
      { id: PLAIN, path: 'figures.1.image', described: true },
      { id: PHOTO, path: 'image', described: true },
    ])
  })
})

describe('keepMediaDetails', () => {
  it('puts back what publishing added beside a file, at any depth, and no other key a schema dropped', () => {
    const published = {
      title: 'Work',
      retired: 'x',
      items: [
        { image: '/a.jpg', imageFocus: '25% 80%', imageAlt: 'A desk', gone: true },
        { image: '/b.jpg' },
      ],
    }
    const read = { title: 'Work', items: [{ image: '/a.jpg' }, { image: '/b.jpg', caption: '' }] }
    expect(keepMediaDetails(read, published)).toEqual({
      title: 'Work',
      items: [{ image: '/a.jpg', imageFocus: '25% 80%', imageAlt: 'A desk' }, { image: '/b.jpg', caption: '' }],
    })
  })

  it('leaves the words the schema did keep', () => {
    expect(keepMediaDetails({ image: '/a.jpg', imageAlt: '' }, { image: '/a.jpg', imageAlt: 'Old' })).toEqual({
      image: '/a.jpg',
      imageAlt: '',
    })
  })
})

describe('altGaps', () => {
  const library = new Map<string, DescribedFile>([
    [PHOTO, { id: PHOTO, name: 'Portrait', mime: 'image/jpeg', alt: { en: 'A person at a desk' } }],
    [PLAIN, { id: PLAIN, name: 'Chart', mime: 'image/webp', alt: {} }],
    [CLIP, { id: CLIP, name: 'Demo', mime: 'video/mp4', alt: {} }],
  ])
  const use = (id: string, locale: MediaUse['locale'], described = false, block = 'bento_grid'): MediaUse => ({
    id,
    page: 'home',
    block,
    locale,
    described,
  })

  it('warns once per picture, with every language it lacks words in and every place it shows', () => {
    const warnings = altGaps(
      [use(PHOTO, 'en'), use(PHOTO, 'ru'), use(PLAIN, 'en'), use(PLAIN, 'en', false, 'gallery'), use(PLAIN, null, false, '(share image)')],
      library,
    )
    expect(warnings).toEqual([
      { id: PLAIN, name: 'Chart', locales: ['en', 'ru'], places: ['home · bento_grid', 'home · gallery', 'home · share image'] },
      { id: PHOTO, name: 'Portrait', locales: ['ru'], places: ['home · bento_grid'] },
    ])
  })

  it('says nothing of a picture the content describes, of a video, or of a file the library lacks', () => {
    expect(altGaps([use(PLAIN, 'en', true), use(CLIP, 'en'), use(STILL, 'en')], library)).toEqual([])
  })

  it('names a place without the brackets the publish path puts round settings', () => {
    expect(placeOf({ page: '(settings)', block: '(profile)' })).toBe('settings · profile')
  })
})

describe('downloadName', () => {
  it("is the library name made safe, with the store's extension", () => {
    expect(downloadName('Hero: v2 / final', 'abc.webp')).toBe('Hero v2 final.webp')
    expect(downloadName('Report.PDF', 'abc.pdf')).toBe('Report.PDF')
    expect(downloadName('tab\there', 'abc.png')).toBe('tab here.png')
  })

  it("keeps the store's key when the file has no name", () => {
    expect(downloadName('  ', 'abc.png')).toBe('abc.png')
  })
})

describe('tags', () => {
  it('are folded to one spelling before they are checked', () => {
    expect(normalizeTag('  Case   Study ')).toBe('case study')
    expect(TAG.test('case study')).toBe(true)
    expect(TAG.test('портрет')).toBe(true)
    expect(TAG.test('-dash')).toBe(false)
    expect(TAG.test('x'.repeat(41))).toBe(false)
  })
})
