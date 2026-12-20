import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { HeroSection } from '../HeroSection'

const useBlock = vi.hoisted(() => vi.fn())
const page = (slug: string) => ({ slug, blocks: [{ id: slug, type: 'about', anchorId: null, content: {}, settings: {} }] })
vi.mock('@/content/ContentProvider', () => ({
  useBlock,
  useContent: () => ({ locale: 'en', isPreview: false, snapshot: { pages: [page('work')], collections: {} } }),
}))
vi.mock('@/content/useProfile', () => ({ useProfile: () => ({ name: 'Norayr Avetisyan, from the profile' }) }))

// As version 42 published it: no `photo`, the name and the role in one line.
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

const renderHero = (content: Partial<typeof hero.content> & { photo?: string } = {}) => {
  useBlock.mockReturnValue({ ...hero, content: { ...hero.content, ...content } })
  return render(
    <MemoryRouter initialEntries={['/']}>
      <HeroSection />
      <Where />
    </MemoryRouter>,
  )
}

function Where() {
  return <p data-testid="where">{useLocation().pathname}</p>
}

describe('HeroSection', () => {
  beforeEach(() => {
    useBlock.mockReset()
  })

  it('makes the thesis the one H1', () => {
    renderHero()
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Interfaces at scale, and the systems under them.')
  })

  it('sets the name large above the H1, with no forced break in it, and the role under it', () => {
    const { container } = renderHero()
    const name = container.querySelector('.hero-name')
    expect(name?.tagName).toBe('P')
    expect(name!.children).toHaveLength(0)
    // A screen reader hears the name as two words, not one.
    expect(name).toHaveTextContent('Norayr Avetisyan')
    expect(name?.className).toMatch(/\bfont-display\b.*\btext-heading-display\b.*\buppercase\b/)
    const role = screen.getByText('Senior Fullstack Engineer')
    expect(name!.compareDocumentPosition(role) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(role.compareDocumentPosition(screen.getByRole('heading', { level: 1 })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('reads an eyebrow without " · " as the role alone, with no name drawn and the photo named from the profile', () => {
    const { container } = renderHero({ eyebrow: 'Senior Fullstack Engineer', photo: '/assets/img/other.webp' } as never)
    expect(container.querySelector('.hero-name')).toBeNull()
    expect(screen.getByText('Senior Fullstack Engineer')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Norayr Avetisyan, from the profile' })).toBeInTheDocument()
  })

  it('marks the open-to-work line with the green dot, hidden from assistive tech', () => {
    renderHero()
    const dot = screen.getByText('Open to senior fullstack roles').closest('p')?.querySelector('[aria-hidden="true"]')
    expect(dot?.className).toMatch(/\bbg-secondary-500\b/)
  })

  it('keeps the highlighted run in the quieter ink, not in the accent: coral is for actions (D5)', () => {
    renderHero()
    const h1 = screen.getByRole('heading', { level: 1 })
    const highlight = within(h1).getByText('and the systems under them.')
    expect(highlight.className).toMatch(/\btext-tertiary-ink\/80\b/)
    expect(h1.innerHTML).not.toMatch(/primary-/)
  })

  // The box sizes the picture (.hero-photo in src/index.css), so it needs no width or height.
  it('shows the robot when the hero has no photo, in its box, with a copy for a phone', () => {
    const { container } = renderHero()
    const robot = container.querySelector('.hero-photo[data-robot] > img')
    expect(robot).toHaveAttribute('src', '/assets/img/hero-robot-v1.webp')
    expect(robot).toHaveAttribute('srcset', '/assets/img/hero-robot-v1.360w.webp 360w, /assets/img/hero-robot-v1.webp 680w')
    expect(robot?.getAttribute('sizes')).toMatch(/\d+vw$/)
  })

  it('starts the scene over when a publish puts a photo in the robot’s place', async () => {
    const { container, rerender } = renderHero()
    await waitFor(() => expect(container.querySelector('.hero-scene')).not.toBeNull())
    const scene = container.querySelector('.hero-scene')
    useBlock.mockReturnValue({ ...hero, content: { ...hero.content, photo: '/assets/img/another.webp' } })
    rerender(
      <MemoryRouter initialEntries={['/']}>
        <HeroSection />
        <Where />
      </MemoryRouter>,
    )
    expect(container.querySelector('.hero-photo')).not.toHaveAttribute('data-robot')
    expect(container.querySelector('.hero-scene')).not.toBeNull()
    expect(container.querySelector('.hero-scene')).not.toBe(scene)
  })

  it('keeps the robot, a decoration, from a screen reader', () => {
    renderHero()
    expect(screen.queryByRole('img')).toBeNull()
  })

  it('crops the photo round the focal point published beside it, and keeps the stylesheet’s own crop without one', () => {
    renderHero({ photo: '/assets/img/other.webp', photoFocus: '40% 5%' } as never)
    expect(screen.getByRole('img', { name: 'Norayr Avetisyan' }).style.objectPosition).toBe('40% 5%')
  })

  it('leaves the stylesheet’s crop for a focal point that is not well formed', () => {
    renderHero({ photo: '/assets/img/other.webp', photoFocus: 'left' } as never)
    expect(screen.getByRole('img', { name: 'Norayr Avetisyan' }).style.objectPosition).toBe('')
  })

  // On a phone the text is the LCP: a low-priority picture never counts toward it in
  // Lighthouse's simulation, and a lazy one would wait for layout on a desktop.
  it('asks for the photo at low priority and at once, after the words in reading order', () => {
    const { container } = renderHero()
    const photo = container.querySelector('.hero-photo > img')!
    expect(photo).toHaveAttribute('fetchpriority', 'low')
    expect(photo).not.toHaveAttribute('loading')
    const lastButton = screen.getByRole('link', { name: 'Email me' })
    expect(lastButton.compareDocumentPosition(photo) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('shows the photo the hero names', () => {
    renderHero({ photo: '/assets/img/another.webp' })
    const photo = screen.getByRole('img', { name: 'Norayr Avetisyan' })
    expect(photo).toHaveAttribute('src', '/assets/img/another.webp')
    expect(photo).not.toHaveAttribute('srcset')
    expect(photo.parentElement).not.toHaveAttribute('data-robot')
  })

  it('names the photo after the name in the eyebrow, in its own language', () => {
    renderHero({ photo: '/assets/img/other.webp', eyebrow: 'Норайр Аветисян · Senior Fullstack Engineer' })
    expect(screen.getByRole('img', { name: 'Норайр Аветисян' })).toBeInTheDocument()
  })

  it('starts nothing invisible and draws nothing beside the words', () => {
    const { container } = renderHero()
    expect(container.querySelector('[class*="opacity-0"]')).toBeNull()
    expect(container.querySelector('svg')).toBeNull()
  })

  it('sends the main button to a route and the second to an address, in the button type role', () => {
    renderHero()
    const main = screen.getByRole('link', { name: 'See the work' })
    const second = screen.getByRole('link', { name: 'Email me' })
    expect(main).toHaveAttribute('href', '/work')
    expect(second).toHaveAttribute('href', 'mailto:someone@example.com')
    for (const button of [main, second]) expect(button.className).toMatch(/\btype-button\b/)
    expect(main).toHaveClass('metal-accent', 'text-primary-fg')
    expect(second).not.toHaveClass('metal-accent')
  })

  it('keeps a button to a page the app draws in the app', () => {
    renderHero()
    fireEvent.click(screen.getByRole('link', { name: 'See the work' }))
    expect(screen.getByTestId('where').textContent).toBe('/work')
  })

  // The CV is a redirect to a file, and this copy has no Lab page: the router would draw NotFound.
  it.each(['/cv', '/lab/', '//example.com/x'])('leaves a button to %s to the browser', (href) => {
    renderHero({ primaryHref: href })
    const main = screen.getByRole('link', { name: 'See the work' })
    expect(main).toHaveAttribute('href', href)
    fireEvent.click(main)
    expect(screen.getByTestId('where').textContent).toBe('/')
  })

  it('draws no empty role line when the eyebrow ends at its separator', () => {
    const { container } = renderHero({ eyebrow: 'Norayr Avetisyan · ' })
    expect(container.querySelector('p.font-semibold')).toBeNull()
  })
})
