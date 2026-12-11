import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ImpactStrip } from '../ImpactStrip'

const useBlock = vi.hoisted(() => vi.fn())
const section = [{ id: 's', type: 'about', anchorId: null, content: {}, settings: {} }]
vi.mock('@/content/ContentProvider', () => ({
  useBlock,
  useContent: () => ({
    locale: 'en',
    isPreview: false,
    snapshot: { pages: [{ slug: 'about', blocks: section }], collections: {} },
  }),
}))

const stats = [
  { value: 10, prefix: '', suffix: 'M+', label: 'Monthly users' },
  { value: 8, prefix: '', suffix: '', label: 'Years shipping' },
]

function Where() {
  return <p data-testid="where">{useLocation().pathname}</p>
}

const renderStrip = () =>
  render(
    <MemoryRouter initialEntries={['/']}>
      <ImpactStrip />
      <Where />
    </MemoryRouter>,
  )

const withStats = (list: Record<string, unknown>[]) => ({ content: { label: 'Evidence', stats: list }, settings: {}, anchorId: null })

describe('ImpactStrip', () => {
  beforeEach(() => useBlock.mockReset())

  it('prints the final numbers from the first render', () => {
    // A block published before the count-up went still carries this setting.
    useBlock.mockReturnValue({
      content: { label: 'By the numbers', stats },
      settings: { animateCounters: true },
      anchorId: null,
    })
    renderStrip()
    expect(screen.getByText('10M+')).toBeInTheDocument()
    expect(screen.getByText('8')).toBeInTheDocument()
  })

  it('names where each number comes from, when it says', () => {
    useBlock.mockReturnValue(withStats([{ ...stats[0], source: 'MTS Web Services' }, stats[1]!]))
    renderStrip()
    expect(screen.getByText('MTS Web Services')).toBeInTheDocument()
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
  })

  it('links nothing while no stat names its proof, as in every version before 0047', () => {
    useBlock.mockReturnValue(withStats([{ ...stats[0], source: 'MTS Web Services' }, { ...stats[1], href: '' }]))
    renderStrip()
    expect(screen.queryByRole('link')).toBeNull()
  })

  it('makes a number with a proof one link, named by what it counts and where it comes from', () => {
    useBlock.mockReturnValue(withStats([{ ...stats[0], source: 'MTS Web Services', href: '/about' }, stats[1]!]))
    renderStrip()
    const link = screen.getByRole('link')
    expect(link).toHaveAttribute('href', '/about')
    expect(link).toHaveAccessibleName('10M+ Monthly users MTS Web Services')
    expect(screen.getByText('8').closest('a')).toBeNull()
  })

  it('stays in the app for a page it draws', () => {
    useBlock.mockReturnValue(withStats([{ ...stats[0], href: '/about' }]))
    renderStrip()
    fireEvent.click(screen.getByRole('link'))
    expect(screen.getByTestId('where').textContent).toBe('/about')
  })

  it('leaves an address the app does not draw to the browser', () => {
    useBlock.mockReturnValue(withStats([{ ...stats[0], href: '/cv' }, { ...stats[1], href: 'https://github.com/Noro97' }]))
    renderStrip()
    const [cv, github] = screen.getAllByRole('link')
    expect(github).toHaveAttribute('href', 'https://github.com/Noro97')
    fireEvent.click(cv!)
    expect(screen.getByTestId('where').textContent).toBe('/')
  })

  it('draws the line to the source for the eye alone', () => {
    useBlock.mockReturnValue(withStats([{ ...stats[0], source: 'MTS Web Services', href: '/about' }]))
    const { container } = renderStrip()
    const line = container.querySelector('[data-proof-line]')
    expect(line).not.toBeNull()
    expect(line).toHaveAttribute('aria-hidden', 'true')
  })
})
