import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMatrixRain } from '../matrix-rain'

const context = { scale: vi.fn(), clearRect: vi.fn(), fillText: vi.fn() }
let frames: Map<number, FrameRequestCallback>

const canvasOf = () => {
  const canvas = document.createElement('canvas')
  Object.defineProperties(canvas, { clientWidth: { value: 380 }, clientHeight: { value: 380 } })
  vi.spyOn(canvas, 'getContext').mockReturnValue(context as unknown as CanvasRenderingContext2D)
  return canvas
}
const reduceMotion = (matches: boolean) => vi.spyOn(window, 'matchMedia').mockReturnValue({ matches } as MediaQueryList)
/** Runs the frames now waiting, as the browser would at this time. */
const paint = (now: number) => {
  const waiting = [...frames.values()]
  frames.clear()
  waiting.forEach((callback) => callback(now))
}

describe('createMatrixRain', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    frames = new Map()
    let id = 0
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
      frames.set(++id, callback)
      return id
    })
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((frame) => void frames.delete(frame))
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('rises from nothing while shown, then fades and leaves no frame waiting once hidden', () => {
    reduceMotion(false)
    const canvas = canvasOf()
    const rain = createMatrixRain(canvas)
    expect(frames.size).toBe(0)
    const start = performance.now()
    rain(true)
    paint(start + 200)
    const early = Number(canvas.style.opacity)
    expect(early).toBeGreaterThan(0)
    expect(early).toBeLessThan(1)
    paint(start + 3000)
    expect(canvas.style.opacity).toBe('1')
    expect(context.fillText).toHaveBeenCalled()

    rain(false)
    paint(start + 3200)
    expect(Number(canvas.style.opacity)).toBeLessThan(1)
    expect(frames.size).toBe(1)
    paint(start + 6000)
    expect(canvas.style.opacity).toBe('0')
    expect(frames.size).toBe(0)
  })

  it('picks the same rain up when shown again before it has faded', () => {
    reduceMotion(false)
    const canvas = canvasOf()
    const rain = createMatrixRain(canvas)
    const start = performance.now()
    rain(true)
    paint(start + 3000)
    rain(false)
    paint(start + 3200)
    rain(true)
    expect(frames.size).toBe(1)
    expect(context.scale).toHaveBeenCalledTimes(1)
    const faded = Number(canvas.style.opacity)
    paint(start + 3300)
    expect(Number(canvas.style.opacity)).toBeGreaterThan(faded)
  })

  it('never starts under reduced motion', () => {
    reduceMotion(true)
    createMatrixRain(canvasOf())(true)
    expect(frames.size).toBe(0)
    expect(context.fillText).not.toHaveBeenCalled()
  })
})
