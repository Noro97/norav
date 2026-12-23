import { fireEvent, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useModalChrome } from '../useModalChrome'

const locked = () => document.documentElement.style.overflow

describe('useModalChrome', () => {
  afterEach(() => document.documentElement.removeAttribute('style'))

  // index.css gives the root element an overflow of its own, so the viewport scrolls by the root's and ignores the body's.
  it('holds the page still by its root element, whose overflow is the one the viewport takes', () => {
    const { unmount } = renderHook(() => useModalChrome(() => undefined))
    expect(locked()).toBe('hidden')
    unmount()
    expect(locked()).toBe('')
  })

  it('leaves the published palette on the root element alone', () => {
    document.documentElement.style.setProperty('--color-background', '#101010')
    renderHook(() => useModalChrome(() => undefined)).unmount()
    expect(document.documentElement.style.getPropertyValue('--color-background')).toBe('#101010')
  })

  it('lets the page go only when the last of two closes', () => {
    const first = renderHook(() => useModalChrome(() => undefined))
    const second = renderHook(() => useModalChrome(() => undefined))
    first.unmount()
    expect(locked()).toBe('hidden')
    second.unmount()
    expect(locked()).toBe('')
  })

  it('closes on Escape', () => {
    const onClose = vi.fn()
    renderHook(() => useModalChrome(onClose))
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(1)
  })
})
