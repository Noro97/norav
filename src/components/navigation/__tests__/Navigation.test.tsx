import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { LanguageSwitch, Navigation } from '../Navigation'

vi.mock('@/content/ContentProvider', () => ({ useContent: () => ({ locale: 'en', isRefreshing: false }) }))
vi.mock('@/content/navigation', async (original) => ({
  ...(await original<typeof import('@/content/navigation')>()),
  useNavigation: () => [
    { id: 'work', label: 'Work', href: '/work', page: 'work', external: false, footerOnly: false },
    { id: 'writing', label: 'Writing', href: '/writing', page: 'writing', external: false, footerOnly: true },
    { id: 'lab', label: 'Lab', href: '/lab/', page: null, external: true, newTab: false, footerOnly: false },
    { id: 'repo', label: 'Repo', href: 'https://github.com/Noro97/norav', page: null, external: true, newTab: true, footerOnly: false },
  ],
}))

describe('Navigation', () => {
  it('leaves out an item that belongs to the footer only', () => {
    render(
      <MemoryRouter>
        <Navigation />
      </MemoryRouter>,
    )
    expect(screen.getByRole('link', { name: 'Work' })).toHaveAttribute('href', '/work')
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

  it('spells the language out in the footer', () => {
    render(<LanguageSwitch slug="home" locale="ru" className="" full />)
    expect(screen.getByRole('link', { name: 'English' })).toHaveAttribute('href', '/')
  })
})

