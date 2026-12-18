import { afterEach, describe, expect, it, vi } from 'vitest'
import { initRevealCard } from '../reveal-card'

const cardOf = () => {
  const card = document.createElement('div')
  card.dataset.radius = '0.22'
  card.dataset.aspect = '1.16'
  document.body.append(card)
  return card
}

describe('initRevealCard', () => {
  afterEach(() => {
    document.body.replaceChildren()
    vi.restoreAllMocks()
  })

  it('starts closed, and Space or Enter toggles it from the keyboard while Escape or leaving it closes it', () => {
    const card = cardOf()
    const destroy = initRevealCard(card)
    expect(card.style.getPropertyValue('--reveal-opacity')).toBe('0.0000')
    card.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))
    expect(card.dataset.active).toBe('true')
    card.dispatchEvent(new KeyboardEvent('keydown', { key: ' ' }))
    expect(card.dataset.active).toBe('false')
    card.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))
    card.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect(card.dataset.active).toBe('false')
    card.dispatchEvent(new KeyboardEvent('keydown', { key: ' ' }))
    card.dispatchEvent(new FocusEvent('focusout'))
    expect(card.dataset.active).toBe('false')
    destroy()
  })

  it('runs a frame only while something moves, and leaves no frame or listener behind', () => {
    const frame = vi.spyOn(window, 'requestAnimationFrame').mockReturnValue(7)
    const cancel = vi.spyOn(window, 'cancelAnimationFrame')
    const card = cardOf()
    const destroy = initRevealCard(card)
    expect(frame).not.toHaveBeenCalled()
    card.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))
    card.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))
    expect(frame).toHaveBeenCalledTimes(1)
    destroy()
    expect(cancel).toHaveBeenCalledWith(7)
    card.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))
    expect(card.dataset.active).toBe('false')
  })

  describe('a hold', () => {
    const pointer = (type: string, init: PointerEventInit) =>
      new PointerEvent(type, { pointerId: 1, pointerType: 'touch', clientX: 50, clientY: 50, bubbles: true, cancelable: true, ...init })

    const heldCard = () => {
      vi.useFakeTimers()
      const card = cardOf()
      const onHold = vi.fn()
      return { card, onHold, destroy: initRevealCard(card, { onHold }) }
    }

    afterEach(() => {
      vi.useRealTimers()
    })

    it('starts as a mouse button goes down and ends once as it comes up', () => {
      const { card, onHold, destroy } = heldCard()
      card.dispatchEvent(pointer('pointerenter', { pointerType: 'mouse' }))
      expect(onHold).not.toHaveBeenCalled()
      card.dispatchEvent(pointer('pointerdown', { pointerType: 'mouse' }))
      expect(onHold).toHaveBeenLastCalledWith(true)
      card.dispatchEvent(pointer('pointerup', { pointerType: 'mouse' }))
      card.dispatchEvent(pointer('pointerleave', { pointerType: 'mouse' }))
      expect(onHold.mock.calls).toEqual([[true], [false]])
      destroy()
    })

    it('ignores a right click, and a Mac’s control and click', () => {
      const { card, onHold, destroy } = heldCard()
      card.dispatchEvent(pointer('pointerdown', { pointerType: 'mouse', button: 2 }))
      card.dispatchEvent(pointer('pointerdown', { pointerType: 'mouse', ctrlKey: true }))
      expect(onHold).not.toHaveBeenCalled()
      destroy()
    })

    it('starts under a finger that stays put, opens no menu, and ends when the page takes the touch', () => {
      const { card, onHold, destroy } = heldCard()
      card.dispatchEvent(pointer('pointerdown', {}))
      expect(onHold).not.toHaveBeenCalled()
      vi.advanceTimersByTime(250)
      expect(onHold.mock.calls).toEqual([[true]])
      expect(card.dispatchEvent(pointer('contextmenu', {}))).toBe(false)
      card.dispatchEvent(pointer('pointercancel', {}))
      expect(onHold.mock.calls).toEqual([[true], [false]])
      destroy()
    })

    it('never starts under a finger that taps, scrubs or scrolls', () => {
      const { card, onHold, destroy } = heldCard()
      card.dispatchEvent(pointer('pointerdown', {}))
      card.dispatchEvent(pointer('pointerup', {}))
      card.dispatchEvent(pointer('pointerdown', {}))
      card.dispatchEvent(pointer('pointermove', { clientX: 80 }))
      vi.advanceTimersByTime(250)
      card.dispatchEvent(pointer('pointercancel', {}))
      vi.advanceTimersByTime(250)
      expect(onHold).not.toHaveBeenCalled()
      destroy()
    })

    it('ends when the card goes away', () => {
      const { card, onHold, destroy } = heldCard()
      card.dispatchEvent(pointer('pointerdown', { pointerType: 'mouse' }))
      destroy()
      expect(onHold.mock.calls).toEqual([[true], [false]])
    })
  })
})
