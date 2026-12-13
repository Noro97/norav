import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useAppStore } from '@/store/useAppStore'
import { TerminalSlot } from '../TerminalSlot'

const useBlock = vi.hoisted(() => vi.fn())
vi.mock('@/content/ContentProvider', () => ({ useBlock }))
vi.mock('@/i18n/lazy-namespaces', () => ({ loadNamespaces: () => Promise.resolve() }))
vi.mock('../TerminalFooter', () => ({ TerminalFooter: () => <section aria-label="Terminal" /> }))

const footer = (labels: { terminalOpenLabel?: string; terminalCloseLabel?: string }) => ({
  anchorId: null,
  settings: {},
  content: labels,
})

describe('TerminalSlot', () => {
  beforeEach(() => {
    useAppStore.setState({ terminalOpen: false })
    useBlock.mockReturnValue(footer({ terminalOpenLabel: '$ open terminal', terminalCloseLabel: '$ close terminal' }))
  })

  it('opens and closes the terminal, and says which it is', async () => {
    render(<TerminalSlot blockId="t" />)
    const toggle = screen.getByRole('button', { name: '$ open terminal' })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(toggle).toHaveAttribute('aria-controls', 'terminal')
    expect(screen.queryByRole('region', { name: 'Terminal' })).toBeNull()

    fireEvent.click(toggle)
    expect(useAppStore.getState().terminalOpen).toBe(true)
    expect(screen.getByRole('button', { name: '$ close terminal' })).toHaveAttribute('aria-expanded', 'true')
    expect(await screen.findByRole('region', { name: 'Terminal' })).toBeInTheDocument()
  })

  it('opens the terminal right under its button, both across the footer\'s twelve columns', async () => {
    useAppStore.setState({ terminalOpen: true })
    const { container } = render(<TerminalSlot blockId="t" />)
    const root = container.firstElementChild as HTMLElement
    expect(root).toHaveClass('col-span-full')
    const button = screen.getByRole('button', { name: '$ close terminal' })
    const slot = container.querySelector('#terminal') as HTMLElement
    expect(button.compareDocumentPosition(slot) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(await screen.findByRole('region', { name: 'Terminal' })).toBeInTheDocument()
  })

  it('draws nothing while the footer has no words for the button, since nothing could open it', () => {
    useBlock.mockReturnValue(footer({}))
    const { container } = render(<TerminalSlot blockId="t" />)
    expect(container).toBeEmptyDOMElement()
  })

  it('takes its words from the footer block', () => {
    render(<TerminalSlot blockId="t" />)
    expect(useBlock).toHaveBeenCalledWith('site_footer')
  })
})
