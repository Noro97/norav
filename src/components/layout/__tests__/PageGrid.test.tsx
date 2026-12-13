import { createRef } from 'react'
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { PageGrid } from '../PageGrid'

describe('PageGrid', () => {
  it('draws the page column as a div by default, with what it holds inside', () => {
    render(<PageGrid data-testid="grid"><p>Inside</p></PageGrid>)
    const grid = screen.getByTestId('grid')
    expect(grid.tagName).toBe('DIV')
    expect(grid).toHaveClass('page-grid')
    expect(grid).not.toHaveClass('page-grid--columns')
    expect(grid).toContainElement(screen.getByText('Inside'))
  })

  it('splits into the twelve columns when asked, for children that span them', () => {
    render(<PageGrid columns data-testid="grid" />)
    expect(screen.getByTestId('grid')).toHaveClass('page-grid', 'page-grid--columns')
  })

  it('is the landmark it is given, so a header or a footer needs no wrapper', () => {
    render(<PageGrid as="footer" aria-label="Site" />)
    expect(screen.getByRole('contentinfo', { name: 'Site' })).toHaveClass('page-grid')
  })

  it('keeps its own classes after the caller\'s and passes the ref through', () => {
    const ref = createRef<HTMLElement>()
    render(<PageGrid ref={ref} className="py-3 flex" data-testid="grid" />)
    expect(ref.current).toBe(screen.getByTestId('grid'))
    expect(ref.current?.className).toBe('page-grid py-3 flex')
  })
})
