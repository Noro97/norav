import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useAppStore } from '@/store/useAppStore'
import { followed } from '@/test/followed'
import { SiteFooter } from '../SiteFooter'

const useBlock = vi.hoisted(() => vi.fn())
const useContent = vi.hoisted(() => vi.fn())
vi.mock('@/content/ContentProvider', () => ({ useBlock, useContent }))
vi.mock('@/content/navigation', () => ({
  useNavigation: () => [
    { id: 'work', label: 'Work', href: '/work', page: 'work', external: false, placement: 'both' },
    { id: 'writing', label: 'Writing', href: '/writing', page: 'writing', external: false, placement: 'footer' },
    { id: 'about', label: 'About', href: '/about', page: 'about', external: false, placement: 'header' },
    { id: 'lab', label: 'Lab', href: '/lab/', page: null, external: true, newTab: false, placement: 'footer' },
    { id: 'repo', label: 'Repo', href: 'https://github.com/Noro97/norav', page: null, external: true, newTab: true, placement: 'footer' },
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

  it('leaves the terminal\'s button to the terminal, which draws it above itself', () => {
    useContent.mockReturnValue(site(true))
    renderFooter()
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('lists an item kept out of the menu, and one in both', () => {
    useContent.mockReturnValue(site(true))
    renderFooter()
    expect(screen.getByRole('link', { name: 'Writing' })).toHaveAttribute('href', '/writing')
    expect(screen.getByRole('link', { name: 'Work' })).toHaveAttribute('href', '/work')
  })

  it('leaves out an item placed in the menu only', () => {
    useContent.mockReturnValue(site(true))
    renderFooter()
    expect(screen.queryByRole('link', { name: 'About' })).toBeNull()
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

  it('links the email and the CV', () => {
    useContent.mockReturnValue(site(true))
    renderFooter()
    expect(screen.getByRole('link', { name: 'someone@example.com' })).toHaveAttribute('href', 'mailto:someone@example.com')
    expect(screen.getByRole('link', { name: 'CV (PDF)' })).toHaveAttribute('href', '/cv')
  })
})
