import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextOffset, startTextLoop } from '../text-loop'

describe('nextOffset', () => {
  it('slides back by the step, and starts again after one run', () => {
    expect(nextOffset(0, 10, 100)).toBe(-10)
    expect(nextOffset(-95, 10, 100)).toBe(-5)
  })
})

describe('startTextLoop', () => {
  let frames: FrameRequestCallback[] = []
  let now = 0
  const play = (count: number) => {
    for (let index = 0; index < count; index += 1) {
      now += 16
      frames.splice(0).forEach((frame) => frame(now))
    }
  }
  const setUp = (isHeld: () => boolean, width = 1000) => {
    const text = document.createElementNS('http://www.w3.org/2000/svg', 'textPath') as SVGTextPathElement
    const run = { getComputedTextLength: () => width } as SVGTextContentElement
    return { text, stop: startTextLoop({ text, run, isHeld }), offset: () => Number(text.getAttribute('startOffset')) }
  }

  beforeEach(() => {
    frames = []
    now = 0
    vi.stubGlobal('requestAnimationFrame', (frame: FrameRequestCallback) => frames.push(frame))
    vi.stubGlobal('cancelAnimationFrame', () => (frames = []))
  })
  afterEach(() => vi.unstubAllGlobals())

  it('moves the text back along the path, never by more than one run', () => {
    const loop = setUp(() => false, 50)
    play(20)
    expect(loop.offset()).toBeLessThan(0)
    play(400)
    expect(loop.offset()).toBeGreaterThan(-50)
    expect(loop.offset()).toBeLessThanOrEqual(0)
  })

  it('eases to a stop while held, and moves again after', () => {
    let held = false
    const loop = setUp(() => held)
    play(20)
    held = true
    play(200)
    const stopped = loop.offset()
    play(50)
    expect(loop.offset()).toBe(stopped)
    held = false
    play(50)
    expect(loop.offset()).toBeLessThan(stopped)
  })

  it('stays where it is until the run has a width, and after it is stopped', () => {
    const unmeasured = setUp(() => false, 0)
    play(20)
    expect(unmeasured.text.hasAttribute('startOffset')).toBe(false)

    const loop = setUp(() => false)
    play(20)
    const last = loop.offset()
    loop.stop()
    play(20)
    expect(loop.offset()).toBe(last)
  })
})
