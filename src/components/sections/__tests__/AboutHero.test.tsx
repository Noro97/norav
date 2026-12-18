import { fireEvent, render, screen, within } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AboutHero } from '../AboutHero'

const useBlock = vi.hoisted(() => vi.fn())
vi.mock('@/content/ContentProvider', () => ({ useBlock }))
vi.mock('@/content/useProfile', () => ({
  useProfile: () => ({
    name: 'Norayr Avetisyan, from the profile',
    email: 'someone@example.com',
    links: { site: 'https://norav.dev', github: 'https://github.com/Noro97', linkedin: 'https://www.linkedin.com/in/x/', telegram: '' },
  }),
}))
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }))

// As version 45 publishes it.
const about = {
  anchorId: 'about',
  settings: { photo: '/assets/img/norayr-avetisyan.webp', cvHref: '/cv', showStatusBadge: true },
  content: {
    name: 'Norayr Avetisyan',
    role: 'Senior Fullstack Engineer: TypeScript, React, Next.js, Node.js',
    sectionLabel: 'About',
    statusLabel: 'Open to work',
    bio: {
      lead: [{ text: 'I build interfaces that many people use, and the systems they run on.', accent: 'main' }],
      paragraphs: [{ text: "I've written JavaScript and TypeScript since 2018." }, { text: 'In 2025 I founded Proof App.' }],
    },
    facts: [
      { label: 'Location', value: 'Yerevan, Armenia (UTC+4)' },
      { label: 'Experience', value: '8+ years' },
    ],
    cvLabel: 'Download CV',
    socials: [
      { href: 'https://github.com/Noro97', icon: 'github', label: 'GitHub' },
      { href: 'mailto:someone@example.com', icon: 'email', label: 'Email' },
    ],
  },
}

const renderAbout = (settings: Record<string, unknown> = {}) => {
  useBlock.mockReturnValue({ ...about, settings: { ...about.settings, ...settings } })
  return render(<AboutHero />)
}

describe('AboutHero', () => {
  beforeEach(() => {
    useBlock.mockReset()
    // Less motion, so the badge turns at once, with no frames to play.
    vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
  })
  afterEach(() => vi.unstubAllGlobals())

  it('makes the name the page\'s one H1, the role under it, and draws no eyebrow above it (S30)', () => {
    renderAbout()
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Norayr Avetisyan')
    expect(screen.getByText(/^Senior Fullstack Engineer/)).toBeInTheDocument()
    expect(screen.queryByText('About')).toBeNull()
  })

  it('says I\'m open to work beside the role, off the photo, when the badge is on', () => {
    const { unmount } = renderAbout()
    const status = screen.getByText('Open to work')
    expect(status.closest('figure, [data-about-photo]')).toBeNull()
    unmount()
    renderAbout({ showStatusBadge: false })
    expect(screen.queryByText('Open to work')).toBeNull()
  })

  it('asks for the photo at low priority, with the copy for a phone, so a phone paints its words first (S30)', () => {
    renderAbout()
    const photo = screen.getByRole('img', { name: 'Norayr Avetisyan' })
    expect(photo).toHaveAttribute('fetchpriority', 'low')
    expect(photo).toHaveAttribute('srcset', '/assets/img/norayr-avetisyan.360w.webp 360w, /assets/img/norayr-avetisyan.webp 680w')
    expect(photo.getAttribute('sizes')).toMatch(/\d+vw$/)
  })

  it('crops the photo round the focal point published beside it, and keeps the stylesheet’s without one', () => {
    renderAbout({ photoFocus: '40% 5%' })
    expect(screen.getByRole('img', { name: 'Norayr Avetisyan' }).style.objectPosition).toBe('40% 5%')
  })

  it('leaves the stylesheet’s crop when there is no focal point', () => {
    renderAbout()
    expect(screen.getByRole('img', { name: 'Norayr Avetisyan' }).style.objectPosition).toBe('')
  })

  it('hangs the photo as a badge a button turns over, with the second photo on its back (owner, 2026-12-19)', () => {
    const { container } = renderAbout({ photo: '/assets/img/portrait-normal-v1.webp' })
    const photo = screen.getByRole('img', { name: 'Norayr Avetisyan' })
    expect(photo).toHaveAttribute('fetchpriority', 'low')
    expect(photo.getAttribute('srcset')).toContain('portrait-normal-v1.400w.webp 400w')
    expect(container.querySelector('img[src*="portrait-matrix"]')).toHaveAttribute('alt', '')

    const turn = screen.getByRole('button', { name: 'badge.turn' })
    const card = container.querySelector('[data-side]')
    expect(turn).toHaveAttribute('aria-pressed', 'false')
    expect(card).toHaveAttribute('data-side', 'front')
    fireEvent.click(turn)
    expect(turn).toHaveAttribute('aria-pressed', 'true')
    expect(card).toHaveAttribute('data-side', 'back')
    fireEvent.click(turn)
    expect(card).toHaveAttribute('data-side', 'front')
  })

  it('leaves the second photo out of the page as it is prerendered', () => {
    useBlock.mockReturnValue({ ...about, settings: { ...about.settings, photo: '/assets/img/portrait-normal-v1.webp' } })
    const html = renderToString(<AboutHero />)
    expect(html).toContain('portrait-normal-v1.webp')
    expect(html).not.toContain('portrait-matrix')
  })

  it('shows another photo as it is, with no copies it does not have', () => {
    renderAbout({ photo: '/assets/img/another.webp' })
    const photo = screen.getByRole('img', { name: 'Norayr Avetisyan' })
    expect(photo).toHaveAttribute('src', '/assets/img/another.webp')
    expect(photo).not.toHaveAttribute('srcset')
  })

  it('tells the bio, the facts as a list of terms, and every way to reach me', () => {
    renderAbout()
    expect(screen.getByText(/I build interfaces that many people use/)).toBeInTheDocument()
    expect(screen.getByText('In 2025 I founded Proof App.')).toBeInTheDocument()
    const facts = screen.getAllByRole('term')[0]!.closest('dl')!
    expect(within(facts).getAllByRole('term').map((term) => term.textContent)).toEqual(['Location', 'Experience'])
    expect(within(facts).getAllByRole('definition').map((value) => value.textContent)).toEqual(['Yerevan, Armenia (UTC+4)', '8+ years'])
    expect(screen.getByRole('link', { name: 'Download CV' })).toHaveAttribute('href', '/cv')
    expect(screen.getByRole('link', { name: 'someone@example.com' })).toHaveAttribute('href', 'mailto:someone@example.com')
    expect(screen.getByRole('button', { name: 'contact.copy' })).toBeInTheDocument()
    const github = screen.getByRole('link', { name: 'GitHub' })
    expect(github).toHaveAttribute('target', '_blank')
    expect(github).toHaveAttribute('rel', 'noopener noreferrer')
  })
})
