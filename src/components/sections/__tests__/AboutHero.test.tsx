import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AboutHero } from '../AboutHero'

const useBlock = vi.hoisted(() => vi.fn())
const { acquireGL, canDrawHeavy, isSoftware, scene } = vi.hoisted(() => ({
  acquireGL: vi.fn(),
  canDrawHeavy: vi.fn(() => true),
  isSoftware: vi.fn(() => false),
  scene: { flip: vi.fn(), setBack: vi.fn(), setCalm: vi.fn(), dispose: vi.fn() },
}))
vi.mock('@/gl/acquire', () => ({ acquireGL, isSoftware }))
vi.mock('@/motion/canRunHeavy', () => ({ canDrawHeavy }))
vi.mock('@/lib/lanyard/scene', () => ({
  startLanyard: ({ onTurn }: { onTurn: (isBack: boolean) => void }) => {
    scene.flip.mockImplementation(() => onTurn(true))
    return scene
  },
}))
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
    vi.clearAllMocks()
    isSoftware.mockReturnValue(false)
    canDrawHeavy.mockReturnValue(true)
    acquireGL.mockReturnValue(null)
    // jsdom has neither of these: pictures that decode, and the page's fonts.
    HTMLImageElement.prototype.decode = () => Promise.resolve()
    Object.defineProperty(document, 'fonts', { configurable: true, value: { load: () => Promise.resolve([]) } })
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

  it.each([
    ['there is no WebGL', null, false],
    ['the processor would draw it', { gl: { getExtension: () => null }, release: vi.fn() }, true],
  ])('keeps the still card where %s', async (_, lease, software) => {
    acquireGL.mockReturnValue(lease)
    isSoftware.mockReturnValue(software)
    const { container } = renderAbout({ photo: '/assets/img/portrait-normal-v1.webp' })
    const photo = screen.getByRole('img', { name: 'Norayr Avetisyan' })
    expect(photo).toHaveAttribute('fetchpriority', 'low')
    expect(photo.getAttribute('srcset')).toContain('portrait-normal-v1.400w.webp 400w')
    await waitFor(() => expect(container.querySelector('[data-swings]')).toHaveAttribute('data-state', 'still'))
    expect(screen.queryByRole('button', { name: 'badge.turn' })).not.toBeInTheDocument()
  })

  it('keeps the still card, and asks for no context, where data is saved or the machine is weak', async () => {
    canDrawHeavy.mockReturnValue(false)
    acquireGL.mockReturnValue({ gl: { getExtension: () => null }, release: vi.fn() })
    const { container } = renderAbout({ photo: '/assets/img/portrait-normal-v1.webp' })
    await waitFor(() => expect(container.querySelector('[data-swings]')).toHaveAttribute('data-state', 'still'))
    expect(acquireGL).not.toHaveBeenCalled()
  })

  it('hangs the badge with the second photo on its back, and a button turns it (owner, 2026-12-19)', async () => {
    const release = vi.fn()
    acquireGL.mockReturnValue({ gl: { getExtension: () => null }, release })
    const { container, unmount } = renderAbout({ photo: '/assets/img/portrait-normal-v1.webp' })
    const turn = await screen.findByRole('button', { name: 'badge.turn' })
    expect(container.querySelector('[data-swings]')).toHaveAttribute('data-state', 'live')
    await waitFor(() => expect(scene.setBack).toHaveBeenCalled())
    expect(turn).toHaveAttribute('aria-pressed', 'false')
    fireEvent.click(turn)
    expect(scene.flip).toHaveBeenCalledTimes(1)
    expect(turn).toHaveAttribute('aria-pressed', 'true')

    unmount()
    expect(scene.dispose).toHaveBeenCalled()
    expect(release).toHaveBeenCalled()
  })

  it('hangs nothing when the context goes, or the page does, while the badge is loading', async () => {
    const loseContext = vi.fn()
    const release = vi.fn()
    acquireGL.mockReturnValue({ gl: { getExtension: () => ({ loseContext }) }, release })
    const { container, unmount } = renderAbout({ photo: '/assets/img/portrait-normal-v1.webp' })
    fireEvent(acquireGL.mock.calls[0]![0], new Event('webglcontextlost'))
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)))
    expect(container.querySelector('[data-swings]')).toHaveAttribute('data-state', 'still')
    expect(container.querySelector('canvas')).toBeNull()
    unmount()
    expect(release).toHaveBeenCalledTimes(1)
    expect(loseContext).toHaveBeenCalledTimes(1)
  })

  it('puts the still card back when the browser takes the context away', async () => {
    acquireGL.mockReturnValue({ gl: { getExtension: () => null }, release: vi.fn() })
    const { container } = renderAbout({ photo: '/assets/img/portrait-normal-v1.webp' })
    await screen.findByRole('button', { name: 'badge.turn' })
    fireEvent(container.querySelector('canvas')!, new Event('webglcontextlost'))
    expect(container.querySelector('[data-swings]')).toHaveAttribute('data-state', 'still')
    expect(container.querySelector('canvas')).toBeNull()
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
