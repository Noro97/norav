import { describe, expect, it, vi } from 'vitest'
import { createRain } from '../matrix-rain'

const contextOf = () => ({ clearRect: vi.fn(), fillText: vi.fn() }) as unknown as CanvasRenderingContext2D

describe('createRain', () => {
  it('falls in from the top: nothing at first, then glyphs inside the drawing', () => {
    const context = contextOf()
    const draw = createRain(380, 534)
    draw(context, -1)
    expect(context.fillText).not.toHaveBeenCalled()
    draw(context, 400)
    const calls = vi.mocked(context.fillText).mock.calls
    expect(calls.length).toBeGreaterThan(100)
    for (const [, x, y] of calls) {
      expect(x).toBeLessThan(380)
      expect(y).toBeLessThan(534)
    }
  })

  it('wipes the last picture before it draws the next', () => {
    const context = contextOf()
    createRain(100, 100)(context, 10)
    expect(context.clearRect).toHaveBeenCalledWith(0, 0, 100, 100)
  })
})
