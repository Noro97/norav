// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { Dialog } from '../Dialog'

afterEach(cleanup)

describe('Dialog', () => {
  it('closes on Escape and keeps that press to itself, so what opened it stays open', () => {
    const onClose = vi.fn()
    const onKeyUp = vi.fn()
    render(
      <>
        <button type="button" onKeyUp={onKeyUp}>
          Behind
        </button>
        <Dialog title="Picker" onClose={onClose}>
          <input aria-label="Search" />
        </Dialog>
      </>,
    )
    const behind = screen.getByRole('button', { name: 'Behind' })

    fireEvent.keyDown(screen.getByLabelText('Search'), { key: 'Escape' })
    expect(onClose).toHaveBeenCalledOnce()
    fireEvent.keyUp(behind, { key: 'Escape' })
    expect(onKeyUp).not.toHaveBeenCalled()

    // The next press is the next thing's.
    fireEvent.keyUp(behind, { key: 'Escape' })
    expect(onKeyUp).toHaveBeenCalledOnce()
  })
})
