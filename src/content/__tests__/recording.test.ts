import { describe, expect, it } from 'vitest'
import { CLIP, concatList, encodeArgs, frameBox, posterArgs } from '../../../scripts/recording.mjs'

const VIEWPORT = { width: 1280, height: 900 }

describe('frameBox', () => {
  it('grows a wide element to 16:10 round its middle', () => {
    const box = frameBox({ x: 64, y: 100, width: 1146, height: 600 }, VIEWPORT)
    expect(box.width / box.height).toBe(1.6)
    expect(box.width).toBeGreaterThanOrEqual(1146)
    expect(box.x + box.width / 2).toBeCloseTo(64 + 1146 / 2, -1)
    expect(box.y + box.height / 2).toBeCloseTo(400, -1)
  })

  it('grows a tall element sideways', () => {
    const box = frameBox({ x: 600, y: 120, width: 300, height: 400 }, VIEWPORT)
    expect(box.height).toBeGreaterThanOrEqual(400)
    expect(box.width / box.height).toBe(1.6)
  })

  it('keeps the frame on the screen, moving it rather than cutting it', () => {
    const box = frameBox({ x: 900, y: 600, width: 360, height: 280 }, VIEWPORT)
    expect(box.x + box.width).toBeLessThanOrEqual(VIEWPORT.width)
    expect(box.y + box.height).toBeLessThanOrEqual(VIEWPORT.height)
    expect(box.width / box.height).toBe(1.6)
  })

  it('stays below a fixed header, moving down rather than covering it', () => {
    const box = frameBox({ x: 368, y: 96, width: 842, height: 300 }, { ...VIEWPORT, top: 80 })
    expect(box.y).toBeGreaterThanOrEqual(80)
    expect(box.y + box.height).toBeLessThanOrEqual(VIEWPORT.height)
  })

  it('shrinks to the screen when the element is larger', () => {
    const box = frameBox({ x: 0, y: 0, width: 1280, height: 1200 }, VIEWPORT)
    expect(box.height).toBeLessThanOrEqual(VIEWPORT.height)
    expect(box.width).toBeLessThanOrEqual(VIEWPORT.width)
    expect(box.width / box.height).toBe(1.6)
  })

  it('gives even sizes and whole pixels, as 4:2:0 video needs', () => {
    const box = frameBox({ x: 13.4, y: 7.7, width: 333.3, height: 201.1 }, VIEWPORT)
    for (const value of Object.values(box)) expect(Number.isInteger(value)).toBe(true)
    expect(box.width % 2).toBe(0)
    expect(box.height % 2).toBe(0)
  })
})

describe('concatList', () => {
  it('shows each frame until the next arrives, and holds the last to the end', () => {
    const list = concatList(
      [
        { file: 'b.jpg', at: 10.5 },
        { file: 'a.jpg', at: 10 },
      ],
      11.25,
    )
    expect(list).toBe("file 'a.jpg'\nduration 0.500\nfile 'b.jpg'\nduration 0.750\nfile 'b.jpg'\n")
  })

  it('refuses a recording with no frames', () => {
    expect(() => concatList([], 1)).toThrow(/no frames/)
  })
})

describe('encodeArgs', () => {
  const box = { x: 64, y: 40, width: 1152, height: 720 }

  it('crops the frame, scales it to the clip and keeps the clip to its length', () => {
    const args = encodeArgs({ list: 'frames.txt', box, out: 'clip.mp4', format: 'mp4', crf: 30 }).join(' ')
    expect(args).toContain(`crop=1152:720:64:40,scale=${CLIP.width}:${CLIP.height}`)
    expect(args).toContain(`fps=${CLIP.fps}`)
    expect(args).toContain(`-t ${CLIP.seconds}`)
    expect(args).toContain('-an')
  })

  it('writes H.264 that starts playing before it has all arrived', () => {
    const args = encodeArgs({ list: 'frames.txt', box, out: 'clip.mp4', format: 'mp4', crf: 30 })
    expect(args).toEqual(expect.arrayContaining(['libx264', '+faststart', 'yuv420p']))
  })

  it('writes VP9 at constant quality', () => {
    const args = encodeArgs({ list: 'frames.txt', box, out: 'clip.webm', format: 'webm', crf: 38 })
    expect(args.join(' ')).toContain('-c:v libvpx-vp9 -b:v 0 -crf 38')
  })
})

describe('posterArgs', () => {
  it("takes the clip's first frame, so the poster is what the clip opens on", () => {
    expect(posterArgs('clip.mp4', 'clip.webp').join(' ')).toContain('-i clip.mp4 -frames:v 1')
  })
})
