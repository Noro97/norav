import sharp from 'sharp'
import { describe, expect, it, vi } from 'vitest'

vi.mock('../db', () => ({ query: vi.fn(), queryOne: vi.fn() }))

const { inspectFile } = await import('../media-library')

const jpeg = (orientation?: number) => {
  const image = sharp({ create: { width: 1600, height: 900, channels: 3, background: '#123456' } }).jpeg()
  return (orientation ? image.withMetadata({ orientation }) : image).toBuffer()
}

describe('measuring an upload', () => {
  it('gives an image its pixel size', async () => {
    expect(await inspectFile('image/jpeg', await jpeg())).toEqual({ width: 1600, height: 900 })
  })

  it('gives a photo turned by its EXIF orientation the size it is shown at, as a figure\'s frame needs', async () => {
    expect(await inspectFile('image/jpeg', await jpeg(6))).toEqual({ width: 900, height: 1600 })
  })

  it('measures nothing in a video', async () => {
    expect(await inspectFile('video/mp4', Buffer.from('not a picture'))).toEqual({ width: null, height: null })
  })
})
