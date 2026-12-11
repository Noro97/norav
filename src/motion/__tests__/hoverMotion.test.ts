import { afterEach, describe, expect, it, vi } from 'vitest'
import { mayMoveOnHover } from '../hoverMotion'

function device({ hover = true, reducedMotion = false, saveData = false } = {}) {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('reduced-motion') ? reducedMotion : hover }))
  Object.defineProperty(navigator, 'connection', { value: saveData ? { saveData: true } : undefined, configurable: true })
}

describe('mayMoveOnHover', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    Object.defineProperty(navigator, 'connection', { value: undefined, configurable: true })
  })

  it('lets a mouse or trackpad move things', () => {
    device()
    expect(mayMoveOnHover()).toBe(true)
  })

  it('moves nothing for a touch screen, a reader who asked for less motion, or one saving data', () => {
    device({ hover: false })
    expect(mayMoveOnHover()).toBe(false)
    device({ reducedMotion: true })
    expect(mayMoveOnHover()).toBe(false)
    device({ saveData: true })
    expect(mayMoveOnHover()).toBe(false)
  })
})
