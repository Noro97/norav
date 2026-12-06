import { renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { useMotionPreference } from '../useMotionPreference'

const original = window.matchMedia
afterEach(() => {
  window.matchMedia = original
})

describe('useMotionPreference', () => {
  it('is full when the reader has not asked for less motion', () => {
    expect(renderHook(() => useMotionPreference()).result.current).toBe('full')
  })

  it('is gentle under prefers-reduced-motion, never none', () => {
    window.matchMedia = ((query: string) => ({
      matches: query === '(prefers-reduced-motion: reduce)',
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    })) as unknown as typeof window.matchMedia

    expect(renderHook(() => useMotionPreference()).result.current).toBe('gentle')
  })
})
