import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { HeroSection } from '../HeroSection'

const useBlock = vi.hoisted(() => vi.fn())
vi.mock('@/content/ContentProvider', () => ({ useBlock }))

const hero = {
  anchorId: 'hero',
  content: {
    eyebrow: 'Norayr Avetisyan · Senior Fullstack Engineer',
    headline: [
      { text: 'Interfaces at scale,', accent: 'main' },
      { text: 'and the systems under them.', accent: 'highlight' },
    ],
    sub: 'At MTS Web Services I built a design system of 200+ components.',
    primaryLabel: 'See the work',
    primaryHref: '/work',
    secondaryLabel: 'Email me',
    secondaryHref: 'mailto:someone@example.com',
    availability: 'Open to senior fullstack roles',
  },
  settings: {},
}

const renderHero = () =>
  render(
    <MemoryRouter>
      <HeroSection />
    </MemoryRouter>,
  )

describe('HeroSection', () => {
  beforeEach(() => {
    useBlock.mockReset()
    useBlock.mockReturnValue(hero)
  })

  it('makes the thesis the H1, with the name and role above it', () => {
    renderHero()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Interfaces at scale, and the systems under them.',
    )
    expect(screen.getByText('Norayr Avetisyan · Senior Fullstack Engineer')).toBeInTheDocument()
  })

  it('starts nothing invisible', () => {
    const { container } = renderHero()
    expect(container.querySelector('[class*="opacity-0"]')).toBeNull()
  })

  it('keeps the thesis as it was: one H1, its classes untouched by the drawing beside it', () => {
    renderHero()
    expect(screen.getByRole('heading', { level: 1 }).className).toBe(
      'hero-title font-display text-heading-display font-black text-tertiary-ink mt-6 max-w-[6.656em] text-balance leading-[0.98] tracking-[-0.02em]',
    )
  })

  it('draws the systems stack after the words, hidden from assistive tech and below 1024 px, in a box its viewBox reserves', async () => {
    const { container } = renderHero()
    const drawing = await waitFor(() => {
      const svg = container.querySelector('svg[data-drawing="systems-stack"]')
      expect(svg).not.toBeNull()
      return svg
    })

    expect(drawing).toHaveAttribute('aria-hidden', 'true')
    expect(drawing?.textContent).toBe('')
    expect(drawing?.querySelectorAll('[data-plane]')).toHaveLength(4)
    expect(drawing).toHaveAttribute('viewBox')
    expect(drawing).toHaveAttribute('width')
    expect(drawing).toHaveAttribute('height')
    expect(drawing?.closest('.hidden.lg\\:block')).not.toBeNull()

    const availability = screen.getByText('Open to senior fullstack roles')
    expect(availability.compareDocumentPosition(drawing!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('sends the main button to a route and the second to an address', () => {
    renderHero()
    expect(screen.getByRole('link', { name: 'See the work' })).toHaveAttribute('href', '/work')
    expect(screen.getByRole('link', { name: 'Email me' })).toHaveAttribute('href', 'mailto:someone@example.com')
  })
})
