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
})
