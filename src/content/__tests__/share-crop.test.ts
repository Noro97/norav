import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { inflateSync } from 'node:zlib'
import { Resvg } from '@resvg/resvg-js'
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { SnapshotPage } from '@norav/content-schema'
import { drawCrop, HEIGHT, WIDTH, cropTree, imageUri } from '../../../scripts/share-cards.mjs'
import { drawCrops } from '../../../scripts/prerender.mjs'
import { resolveSeo, SITE } from '../PageHead'
import { shareCropOf } from '../share-crop'

const crop = (overrides: Partial<Parameters<typeof shareCropOf>[0]> = {}) =>
  shareCropOf({ site: SITE, slug: 'work/proof', locale: 'en', image: 'https://store.test/a.png', focus: '30% 20%', ...overrides })

describe('which pages get a share crop', () => {
  it('is a page whose own image has a focal point off the middle', () => {
    expect(crop()).toMatchObject({
      image: 'https://store.test/a.png',
      focus: '30% 20%',
      path: expect.stringMatching(/^\/og\/work\/proof\.crop-[0-9a-f]{8}\.png$/),
    })
    expect(crop()?.url).toBe(`${SITE}${crop()?.path}`)
  })

  it.each([
    ['has no image of its own', { image: undefined }],
    ['has no focal point', { focus: undefined }],
    ['has the middle as its focal point, which a link preview cuts anyway', { focus: '50% 50%' }],
    ['has a focal point that is not "x% y%"', { focus: 'top left' }],
    ['has a focal point past the edge', { focus: '30% 120%' }],
    ['has a focal point that is not a string', { focus: 30 }],
  ])('is not a page that %s', (_, overrides) => {
    expect(crop(overrides)).toBeUndefined()
  })

  it('keeps each language’s cut apart, as the cards are', () => {
    expect(crop({ locale: 'ru' })?.path).toMatch(/^\/og\/ru\/work\/proof\.crop-[0-9a-f]{8}\.png$/)
  })

  it('names the file after the image and its focal point, so a new one is a new address', () => {
    const first = crop()?.path
    expect(crop()?.path).toBe(first)
    expect(crop({ focus: '31% 20%' })?.path).not.toBe(first)
    expect(crop({ image: 'https://store.test/b.png' })?.path).not.toBe(first)
  })
})

describe('the share crop the build works out for a page with a focal point on its image', () => {
  const page = (seo: unknown) => ({ slug: 'work/merch', seo, blocks: [] }) as unknown as SnapshotPage
  const cropFor = async (seo: unknown, locale: 'en' | 'ru') => {
    const { cropOf } = await import('@/entry-server')
    return cropOf(page(seo), locale, resolveSeo(page(seo), locale))
  }

  it('asks for a crop of the page’s own image, and leaves og:image as the CMS published it', async () => {
    const seo = { en: { ogImage: 'https://store.test/a.png', ogImageFocus: '30% 20%' } }
    expect(resolveSeo(page(seo), 'en').image).toBe('https://store.test/a.png')
    expect((await cropFor(seo, 'en')).crop).toMatchObject({ image: 'https://store.test/a.png', focus: '30% 20%' })
  })

  it('crops a path in the site’s own folder at its absolute address', async () => {
    expect((await cropFor({ en: { ogImage: '/media/a.png', ogImageFocus: '0% 100%' } }, 'en')).crop?.image).toBe(`${SITE}/media/a.png`)
  })

  it('reads the focal point beside the image it falls back to, in English', async () => {
    expect((await cropFor({ en: { ogImage: 'https://store.test/a.png', ogImageFocus: '30% 20%' } }, 'ru')).crop?.path).toMatch(/^\/og\/ru\//)
  })

  it('asks for nothing without a focal point, with the middle, or with a card the build draws', async () => {
    expect(await cropFor({ en: { ogImage: 'https://store.test/a.png' } }, 'en')).toEqual({})
    expect(await cropFor({ en: { ogImage: 'https://store.test/a.png', ogImageFocus: '50% 50%' } }, 'en')).toEqual({})
    expect(await cropFor({ en: { ogImageFocus: '30% 20%' } }, 'en')).toEqual({})
  })

  it('leaves the browser’s reading of the head without one', () => {
    expect(resolveSeo(page({ en: { ogImage: 'https://store.test/a.png', ogImageFocus: '30% 20%' } }), 'en')).not.toHaveProperty('crop')
  })
})

const paeth = (left: number, up: number, upLeft: number) => {
  const estimate = left + up - upLeft
  const [dLeft, dUp, dUpLeft] = [left, up, upLeft].map((value) => Math.abs(estimate - value)) as [number, number, number]
  return dLeft <= dUp && dLeft <= dUpLeft ? left : dUp <= dUpLeft ? up : upLeft
}

/** A PNG's pixel, by inflating and unfiltering its rows: 8-bit RGBA, which resvg writes. */
function pixelAt(png: Buffer, x: number, y: number): number[] {
  const width = png.readUInt32BE(16)
  const height = png.readUInt32BE(20)
  const data: Buffer[] = []
  for (let at = 8; at < png.length; ) {
    const length = png.readUInt32BE(at)
    if (png.toString('ascii', at + 4, at + 8) === 'IDAT') data.push(png.subarray(at + 8, at + 8 + length))
    at += length + 12
  }
  const raw = inflateSync(Buffer.concat(data))
  const stride = width * 4
  const rows: Buffer[] = []
  for (let row = 0; row < height; row++) {
    const start = row * (stride + 1)
    const filter = raw[start]
    const line = Buffer.from(raw.subarray(start + 1, start + 1 + stride))
    const above = rows[row - 1] ?? Buffer.alloc(stride)
    for (let i = 0; i < stride; i++) {
      const left = i >= 4 ? (line[i - 4] ?? 0) : 0
      const up = above[i] ?? 0
      const upLeft = i >= 4 ? (above[i - 4] ?? 0) : 0
      const add = [0, left, up, (left + up) >> 1, paeth(left, up, upLeft)][filter ?? 0] ?? 0
      line[i] = ((line[i] ?? 0) + add) & 255
    }
    rows.push(line)
  }
  const pixel = rows[y]?.subarray(x * 4, x * 4 + 4)
  return pixel ? [...pixel] : []
}

/** 1000×2000: red above, blue below. Only a crop that follows its focal point shows one colour whole. */
const tall = () =>
  Buffer.from(
    new Resvg(
      '<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="2000"><rect width="1000" height="1000" fill="#ff0000"/><rect y="1000" width="1000" height="1000" fill="#0000ff"/></svg>',
    )
      .render()
      .asPng(),
  )

const pngSize = (bytes: Buffer) => [bytes.readUInt32BE(16), bytes.readUInt32BE(20)]
const RED = [255, 0, 0, 255]
const BLUE = [0, 0, 255, 255]

describe('drawCrop', () => {
  it('draws a 1200×630 PNG', async () => {
    expect(pngSize(await drawCrop({ image: tall(), focus: '30% 20%' }))).toEqual([WIDTH, HEIGHT])
  })

  it('cuts round the focal point', async () => {
    const top = await drawCrop({ image: tall(), focus: '50% 0%' })
    const bottom = await drawCrop({ image: tall(), focus: '50% 100%' })
    expect([pixelAt(top, 600, 315), pixelAt(top, 10, 620)]).toEqual([RED, RED])
    expect([pixelAt(bottom, 600, 315), pixelAt(bottom, 10, 10)]).toEqual([BLUE, BLUE])
  })

  it('sets the focal point as the object-position of an image that covers the card', () => {
    expect(JSON.stringify(cropTree({ image: 'data:image/png;base64,AA==', focus: '30% 20%' }))).toContain(
      '"objectFit":"cover","objectPosition":"30% 20%"',
    )
  })

  it('draws a GIF', async () => {
    const gif = Buffer.from('R0lGODlhAQABAIAAAP8AAP///yH5BAAAAAAALAAAAAABAAEAAAICRAEAOw==', 'base64')
    const png = await drawCrop({ image: gif, focus: '30% 20%' })
    expect(pixelAt(png, 600, 315)).toEqual(RED)
  })

  it('knows a PNG, a JPEG and a GIF by their bytes, not by what a server said', () => {
    expect(imageUri(tall())).toMatch(/^data:image\/png;base64,/)
    expect(imageUri(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0]))).toMatch(/^data:image\/jpeg;base64,/)
    expect(imageUri(Buffer.from('GIF89a......'))).toMatch(/^data:image\/gif;base64,/)
  })

  it('refuses what resvg would draw as an empty card: an SVG, a WebP, an AVIF', async () => {
    const webp = readFileSync(join(__dirname, '../../../public/assets/img/norayr-avetisyan.360w.webp'))
    const avif = Buffer.from('\0\0\0\x1cftypavif\0\0\0\0avifmif1')
    for (const image of [Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>'), webp, avif]) {
      expect(() => imageUri(image)).toThrow(/not a PNG, JPEG or GIF/)
      await expect(drawCrop({ image, focus: '30% 20%' })).rejects.toThrow(/not a PNG, JPEG or GIF/)
    }
  })

  it('refuses an image that is cut off, which would otherwise come out empty', async () => {
    await expect(drawCrop({ image: tall().subarray(0, 60), focus: '30% 20%' })).rejects.toThrow(/can’t be decoded/)
  })
})

describe('drawCrops', () => {
  const dist = mkdtempSync(join(tmpdir(), 'crops-'))
  afterAll(() => rmSync(dist, { recursive: true, force: true }))

  const cut = shareCropOf({ site: SITE, slug: 'work/proof', locale: 'en', image: 'https://store.test/a.png', focus: '50% 0%' })
  if (!cut) throw new Error('the fixture is a page that gets a crop')
  const route = { path: '/work/proof', title: 'Proof', canonical: 'x', image: cut.image, imageAlt: 'A card', crop: cut }
  const plain = { path: '/', title: 'Home', canonical: 'y' }

  let errors: ReturnType<typeof vi.spyOn>
  beforeEach(() => {
    errors = vi.spyOn(console, 'error').mockImplementation(() => {})
  })
  afterEach(() => errors.mockRestore())

  it('writes the cut where og:image will point, and keeps the card’s size tags for it', async () => {
    const [drawn, other] = await drawCrops(dist, [route, plain], { fetchImage: async () => tall() })
    expect(drawn).toEqual({ path: '/work/proof', title: 'Proof', canonical: 'x', image: cut.url, imageAlt: 'A card', card: cut.path })
    expect(other).toEqual(plain)
    const file = join(dist, ...cut.path.split('/').filter(Boolean))
    expect(pngSize(readFileSync(file))).toEqual([WIDTH, HEIGHT])
    expect(errors).not.toHaveBeenCalled()
  })

  it('fetches an image once for every page that has it', async () => {
    const fetchImage = vi.fn(async () => tall())
    await drawCrops(dist, [route, { ...route, path: '/ru/work/proof' }], { fetchImage })
    expect(fetchImage).toHaveBeenCalledTimes(1)
  })

  it('touches nothing, and loads no renderer, when no page has a focal point', async () => {
    const fetchImage = vi.fn()
    expect(await drawCrops(dist, [plain], { fetchImage })).toEqual([plain])
    expect(fetchImage).not.toHaveBeenCalled()
  })

  it.each([
    ['the image can’t be fetched', async () => Promise.reject(new Error('getaddrinfo ENOTFOUND store.test')), 'ENOTFOUND'],
    ['the server answers with an error', async () => Promise.reject(new Error('https://store.test/a.png answered 404')), '404'],
    ['the image is an SVG', async () => Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>'), 'not a PNG'],
    ['the image is a WebP', async () => readFileSync(join(__dirname, '../../../public/assets/img/norayr-avetisyan.360w.webp')), 'not a PNG'],
    ['the bytes are not an image', async () => Buffer.from('not an image'), 'not a PNG'],
    ['the image is cut off', async () => tall().subarray(0, 60), 'decoded'],
  ])('keeps the page’s own image when %s, with one line in the log', async (_, fetchImage, said) => {
    const [kept] = await drawCrops(dist, [route], { fetchImage })
    expect(kept).toEqual({ path: '/work/proof', title: 'Proof', canonical: 'x', image: cut.image, imageAlt: 'A card' })
    expect(errors).toHaveBeenCalledTimes(1)
    const line = String(errors.mock.calls[0]?.[0])
    expect(line).toContain('[prerender] /work/proof keeps its own share image')
    expect(line).toContain(said)
    expect(line).not.toContain('\n')
  })

  it('keeps the image when the cut can’t be written', async () => {
    const notAFolder = join(dist, 'file')
    writeFileSync(notAFolder, '')
    const [kept] = await drawCrops(notAFolder, [route], { fetchImage: async () => tall() })
    expect(kept).toMatchObject({ image: cut.image })
    expect(kept).not.toHaveProperty('card')
    expect(existsSync(join(notAFolder, 'og'))).toBe(false)
  })

  it('writes nothing outside the build', async () => {
    const outside = { ...route, crop: { ...cut, path: '/og/../../escaped.png' } }
    const nested = join(dist, 'nested')
    mkdirSync(nested)
    const [kept] = await drawCrops(nested, [outside], { fetchImage: async () => tall() })
    expect(kept).toMatchObject({ image: cut.image })
    expect(existsSync(join(dist, 'escaped.png'))).toBe(false)
  })
})
