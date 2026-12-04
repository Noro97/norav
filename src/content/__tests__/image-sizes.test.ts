import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { imageSize, measureFolder, SIZED_FOLDER } from '../../../scripts/image-sizes.mjs'
import committed from '../image-sizes.json'

const PUBLIC = resolve(__dirname, '../../../public')

const bytes = (...parts: (number[] | string | Uint8Array)[]) =>
  Uint8Array.from(
    parts.flatMap((part) => (typeof part === 'string' ? [...part].map((c) => c.charCodeAt(0)) : [...part])),
  )
const le16 = (n: number) => [n & 0xff, n >> 8]
const le24 = (n: number) => [n & 0xff, (n >> 8) & 0xff, n >> 16]
const be16 = (n: number) => [n >> 8, n & 0xff]
const be32 = (n: number) => [n >>> 24, (n >> 16) & 0xff, (n >> 8) & 0xff, n & 0xff]
const riff = (chunk: string, data: number[]) => bytes('RIFF', [0, 0, 0, 0], 'WEBP', chunk, le24(data.length), [0], data)

describe('reading an image\'s size from its first bytes', () => {
  it('reads a lossy WebP', () => {
    const frame = [0x10, 0x02, 0x00, 0x9d, 0x01, 0x2a, ...le16(1600), ...le16(1000)]
    expect(imageSize(riff('VP8 ', frame))).toEqual({ width: 1600, height: 1000 })
  })

  it('reads a lossless WebP, which stores each side less one in 14 bits', () => {
    const packed = (1600 - 1) | ((1000 - 1) << 14)
    const frame = [0x2f, packed & 0xff, (packed >> 8) & 0xff, (packed >> 16) & 0xff, (packed >>> 24) & 0xff]
    expect(imageSize(riff('VP8L', frame))).toEqual({ width: 1600, height: 1000 })
  })

  it('reads an extended WebP, which stores its canvas less one in 24 bits', () => {
    const header = [0x10, 0, 0, 0, ...le24(1080 - 1), ...le24(1920 - 1)]
    expect(imageSize(riff('VP8X', header))).toEqual({ width: 1080, height: 1920 })
  })

  it('reads a PNG', () => {
    const png = bytes([0x89], 'PNG', [0x0d, 0x0a, 0x1a, 0x0a], be32(13), 'IHDR', be32(1200), be32(630), [8, 6, 0, 0, 0])
    expect(imageSize(png)).toEqual({ width: 1200, height: 630 })
  })

  it('reads no JPEG: its frame header gives the stored size, and a phone photo is shown turned', () => {
    const app0 = [0xff, 0xe0, ...be16(16), ...bytes('JFIF', [0]), 1, 1, 0, 0, 1, 0, 1, 0, 0]
    const sof0 = [0xff, 0xc0, ...be16(17), 8, ...be16(900), ...be16(1600), 3, 1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1]
    expect(imageSize(bytes([0xff, 0xd8], app0, sof0))).toBeNull()
  })

  it('reads nothing from a file it does not know or that stops short', () => {
    expect(imageSize(bytes('GIF89a', le16(10), le16(10)))).toBeNull()
    expect(imageSize(bytes('RIFF', [0, 0, 0, 0], 'WEBP', 'VP8 '))).toBeNull()
    expect(imageSize(bytes([0xff, 0xd8, 0xff, 0xe0, 0x00]))).toBeNull()
    expect(imageSize(new Uint8Array())).toBeNull()
  })

  it('agrees with the files the site serves', () => {
    const read = (path: string) => imageSize(readFileSync(resolve(PUBLIC, `.${path}`)))
    expect(read('/assets/case-studies/norav/validation-v1.webp')).toEqual({ width: 1600, height: 1000 })
    expect(read('/og.png')).toEqual({ width: 1200, height: 630 })
  })
})

describe('measuring a folder', () => {
  const folder = (files: Record<string, Uint8Array>) => {
    const root = mkdtempSync(join(tmpdir(), 'image-sizes-'))
    for (const [name, content] of Object.entries(files)) {
      mkdirSync(dirname(join(root, 'shots', name)), { recursive: true })
      writeFileSync(join(root, 'shots', name), content)
    }
    return root
  }
  const webp = riff('VP8 ', [0x10, 0x02, 0x00, 0x9d, 0x01, 0x2a, ...le16(1600), ...le16(1000)])

  it('lists every still by the path the site serves it at, and skips the clips', () => {
    const root = folder({ 'a/still.webp': webp, 'a/clip.mp4': bytes('not a picture') })
    expect(measureFolder(root, 'shots')).toEqual({ '/shots/a/still.webp': { width: 1600, height: 1000 } })
  })

  it('stops at a still it can\'t measure, rather than let it fall back to a 16:9 guess', () => {
    expect(() => measureFolder(folder({ 'photo.jpg': bytes([0xff, 0xd8, 0xff, 0xd9]) }), 'shots')).toThrow(/photo\.jpg/)
    expect(() => measureFolder(folder({ 'cut.webp': bytes('RIFF') }), 'shots')).toThrow(/cut\.webp/)
  })
})

describe('the committed sizes of the case-study files', () => {
  it('match the files, so a new capture holds its frame too: run `npm run images:sizes` after adding one', () => {
    expect(committed).toEqual(measureFolder(PUBLIC, SIZED_FOLDER))
  })

  it('cover every capture a figure shows today', () => {
    expect(Object.keys(committed)).toEqual(
      expect.arrayContaining([
        '/assets/case-studies/norav/validation-v1.webp',
        '/assets/case-studies/nova-prism/landing-v1.webp',
        '/assets/case-studies/nova-prism/positions-poster-v1.webp',
        '/assets/case-studies/nova-prism/trading-v1.webp',
      ]),
    )
  })
})
