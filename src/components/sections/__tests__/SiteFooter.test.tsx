import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useAppStore } from '@/store/useAppStore'
import { followed } from '@/test/followed'
import { SiteFooter } from '../SiteFooter'

const useBlock = vi.hoisted(() => vi.fn())
const useContent = vi.hoisted(() => vi.fn())
vi.mock('@/content/ContentProvider', () => ({ useBlock, useContent }))
vi.mock('@/content/useProfile', () => ({
  useProfile: () => ({
    email: 'profile@example.com',
    links: { site: 'https://norav.dev', github: 'https://github.com/x', linkedin: 'https://www.linkedin.com/in/x/', telegram: 'https://t.me/x' },
  }),
}))
vi.mock('@/content/navigation', () => ({
  useNavigation: () => [
    { id: 'work', label: 'Work', href: '/work', page: 'work', external: false },
    { id: 'writing', label: 'Writing', href: '/writing', page: 'writing', external: false },
    { id: 'lab', label: 'Lab', href: '/lab/', page: null, external: true, newTab: false },
    { id: 'repo', label: 'Repo', href: 'https://github.com/Noro97/norav', page: null, external: true, newTab: true },
  ],
}))

const footer = {
  anchorId: null,
  settings: { email: 'someone@example.com', cvHref: '/cv' },
  content: {
    tagline: 'Senior Fullstack Engineer.',
    linksLabel: 'Pages',
    reachLabel: 'Reach me',
    emailLabel: 'someone@example.com',
    cvLabel: 'CV (PDF)',
    colophon: 'React 19.',
    terminalOpenLabel: '$ open terminal',
    terminalCloseLabel: '$ close terminal',
    socials: [],
  },
}

const site = (withTerminal: boolean) => ({
  locale: 'en',
  snapshot: {
    pages: [
      {
        slug: 'site',
        blocks: withTerminal ? [{ id: 't', type: 'terminal_footer', anchorId: 'terminal', content: {}, settings: {} }] : [],
      },
    ],
  },
})

const renderFooter = () =>
  render(
    <MemoryRouter>
      <SiteFooter />
    </MemoryRouter>,
  )

describe('SiteFooter', () => {
  beforeEach(() => {
    useAppStore.setState({ terminalOpen: false })
    useBlock.mockReturnValue(footer)
  })

  it('is part of the page\'s footer, not a landmark of its own, and spans the columns the Lab leaves', () => {
    useContent.mockReturnValue(site(true))
    const { container } = renderFooter()
    expect(screen.queryByRole('contentinfo')).toBeNull()
    expect(container.firstElementChild).toHaveClass('col-span-full', 'xl:col-span-8', 'grid-cols-subgrid')
  })

  it('opens the terminal from under the CV, in the column of the ways to reach me (owner, 2026-12-17)', async () => {
    const user = userEvent.setup()
    useContent.mockReturnValue(site(true))
    renderFooter()
    const button = screen.getByRole('button', { name: '$ open terminal' })
    expect(button).toHaveAttribute('aria-haspopup', 'dialog')
    const cv = screen.getByRole('link', { name: 'CV (PDF)' })
    expect(cv.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    await user.click(button)
    expect(useAppStore.getState().terminalOpen).toBe(true)
  })

  it('draws no terminal button while the footer has no words for it', () => {
    useBlock.mockReturnValue({ ...footer, content: { ...footer.content, terminalOpenLabel: '' } })
    useContent.mockReturnValue(site(true))
    renderFooter()
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('lists every item of the menu, and the other language', () => {
    useContent.mockReturnValue(site(true))
    renderFooter()
    expect(screen.getByRole('link', { name: 'Writing' })).toHaveAttribute('href', '/writing')
    expect(screen.getByRole('link', { name: 'Work' })).toHaveAttribute('href', '/work')
    expect(screen.getByRole('link', { name: 'RU, Русский' })).toHaveAttribute('hreflang', 'ru')
  })

  it('leads to the Lab in the same tab, with a plain link rather than a router Link', () => {
    useContent.mockReturnValue(site(true))
    renderFooter()
    const lab = screen.getByRole('link', { name: 'Lab' })
    expect(lab).toHaveAttribute('href', '/lab/')
    expect(lab).not.toHaveAttribute('target')
    expect(lab).not.toHaveAttribute('rel')
    // A Link would stop the click and draw NotFound where this copy has no Lab page; useRouterLinks routes it where it has one.
    // App's own listener, which lets the click through, is useRouterLinks's to test.
    expect(followed(lab)).toBe(true)
    expect(followed(screen.getByRole('link', { name: 'Writing' }))).toBe(false)
  })

  it('opens a full URL in a new tab', () => {
    useContent.mockReturnValue(site(true))
    renderFooter()
    const repo = screen.getByRole('link', { name: 'Repo' })
    expect(repo).toHaveAttribute('target', '_blank')
    expect(repo).toHaveAttribute('rel', 'noopener noreferrer')
  })

  it('draws the address and the profiles from the profile as icons named by their links, and the CV in words (owner, 2026-12-16)', () => {
    useContent.mockReturnValue(site(true))
    renderFooter()
    const email = screen.getByRole('link', { name: 'someone@example.com' })
    expect(email).toHaveAttribute('href', 'mailto:profile@example.com')
    expect(email).toHaveAttribute('title', 'someone@example.com')
    expect(email).not.toHaveAttribute('target')
    for (const [name, href] of [
      ['GitHub', 'https://github.com/x'],
      ['LinkedIn', 'https://www.linkedin.com/in/x/'],
      ['Telegram', 'https://t.me/x'],
    ]) {
      const link = screen.getByRole('link', { name })
      expect(link).toHaveAttribute('href', href)
      expect(link).toHaveAttribute('target', '_blank')
      expect(link).toHaveTextContent('')
      expect(link.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
      // No frame, and coral under the pointer (owner, 2026-12-20).
      expect(link.className).not.toMatch(/\bborder\b/)
      expect(link).toHaveClass('hover:text-primary-500')
    }
    expect(screen.getByRole('link', { name: 'CV (PDF)' })).toHaveAttribute('href', '/cv')
  })
})
