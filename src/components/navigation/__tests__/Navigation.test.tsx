import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { LanguageSwitch, Navigation } from '../Navigation'

vi.mock('@/content/ContentProvider', () => ({ useContent: () => ({ locale: 'en', isRefreshing: false }) }))
vi.mock('@/content/navigation', async (original) => ({
  ...(await original<typeof import('@/content/navigation')>()),
  useNavigation: () => [
    { id: 'work', label: 'Work', href: '/work', page: 'work', external: false, placement: 'both' },
    { id: 'writing', label: 'Writing', href: '/writing', page: 'writing', external: false, placement: 'footer' },
    { id: 'about', label: 'About', href: '/about', page: 'about', external: false, placement: 'header' },
    { id: 'lab', label: 'Lab', href: '/lab/', page: null, external: true, newTab: false, placement: 'both' },
    { id: 'repo', label: 'Repo', href: 'https://github.com/Noro97/norav', page: null, external: true, newTab: true, placement: 'both' },
  ],
}))

describe('Navigation', () => {
  it('leaves out an item placed in the footer only, and lists one placed in both or the menu', () => {
    render(
      <MemoryRouter>
        <Navigation />
      </MemoryRouter>,
    )
    expect(screen.getByRole('link', { name: 'Work' })).toHaveAttribute('href', '/work')
    expect(screen.getByRole('link', { name: 'About' })).toHaveAttribute('href', '/about')
    expect(screen.queryByRole('link', { name: 'Writing' })).toBeNull()
  })

  it('opens a full URL in a new tab, and a path the router has no page for in this one', () => {
    render(
      <MemoryRouter>
        <Navigation />
      </MemoryRouter>,
    )
    expect(screen.getByRole('link', { name: 'Repo' })).toHaveAttribute('target', '_blank')
    const lab = screen.getByRole('link', { name: 'Lab' })
    expect(lab).toHaveAttribute('href', '/lab/')
    expect(lab).not.toHaveAttribute('target')
  })
})

describe('LanguageSwitch', () => {
  it('links the same page in the other language, as a plain link that names it', () => {
    render(<LanguageSwitch slug="work/norav" locale="en" className="" />)
    const link = screen.getByRole('link', { name: 'RU, Русский' })
    expect(link).toHaveAttribute('href', '/ru/work/norav')
    expect(link).toHaveAttribute('hreflang', 'ru')
    expect(link).toHaveAttribute('lang', 'ru')
  })

  it('leads from the Lab’s pages, which are English only, to the Russian home', () => {
    for (const slug of ['lab', 'lab/globe']) {
      const { unmount } = render(<LanguageSwitch slug={slug} locale="en" className="" />)
      expect(screen.getByRole('link', { name: 'RU, Русский' })).toHaveAttribute('href', '/ru')
      unmount()
    }
  })

  it('spells the language out in the footer', () => {
    render(<LanguageSwitch slug="home" locale="ru" className="" full />)
    expect(screen.getByRole('link', { name: 'English' })).toHaveAttribute('href', '/')
  })
})

