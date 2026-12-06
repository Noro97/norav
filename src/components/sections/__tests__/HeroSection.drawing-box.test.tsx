import { render, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { expect, it, vi } from 'vitest'
import { HeroSection } from '../HeroSection'

const useBlock = vi.hoisted(() => vi.fn())
vi.mock('@/content/ContentProvider', () => ({ useBlock }))

// A file of its own, so the drawing's chunk hasn't come yet in this process:
// React.lazy keeps a module once it has, and any later render would skip the wait.
it('holds the drawing’s box while its chunk comes, so a visit from another page does not shift', async () => {
  useBlock.mockReturnValue({
    anchorId: 'hero',
    content: { eyebrow: 'Name · Role', headline: [{ text: 'A thesis.', accent: 'main' }] },
    settings: {},
  })
  const { container } = render(
    <MemoryRouter>
      <HeroSection />
    </MemoryRouter>,
  )
  const held = container.querySelector('.aspect-\\[12\\/13\\]')
  expect(held).not.toBeNull()
  expect(container.querySelector('svg')).toBeNull()

  const drawing = await waitFor(() => {
    const svg = container.querySelector('svg[data-drawing="systems-stack"]')
    expect(svg).not.toBeNull()
    return svg
  })
  // The same box, its height now set by the drawing's own 240 by 260.
  expect(drawing?.getAttribute('viewBox')).toBe('0 0 240 260')
  expect(`${drawing?.parentElement?.className} aspect-[12/13]`).toBe(held?.className)
})
