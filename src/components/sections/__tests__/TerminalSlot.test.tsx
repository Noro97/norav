import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useAppStore } from '@/store/useAppStore'
import { TerminalSlot } from '../TerminalSlot'

vi.mock('@/i18n/lazy-namespaces', () => ({ loadNamespaces: () => Promise.resolve() }))
vi.mock('../TerminalFooter', () => ({
  TerminalFooter: ({ onClose }: { onClose: () => void }) => (
    <section aria-label="Terminal">
      <button type="button" onClick={onClose}>
        close
      </button>
    </section>
  ),
}))

describe('TerminalSlot', () => {
  beforeEach(() => {
    useAppStore.setState({ terminalOpen: false })
  })

  it('draws nothing, and fetches nothing, until the footer opens the terminal', () => {
    const { container } = render(<TerminalSlot blockId="t" />)
    expect(container).toBeEmptyDOMElement()
  })

  it('draws the terminal while it is open, and closing it tells the footer', async () => {
    useAppStore.setState({ terminalOpen: true })
    render(<TerminalSlot blockId="t" />)
    expect(await screen.findByRole('region', { name: 'Terminal' })).toBeInTheDocument()
    screen.getByRole('button', { name: 'close' }).click()
    expect(useAppStore.getState().terminalOpen).toBe(false)
  })
})
