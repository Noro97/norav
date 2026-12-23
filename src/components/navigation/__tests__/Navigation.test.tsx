import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useNavigate } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { LanguageSwitch, Navigation } from '../Navigation'

vi.mock('@/content/ContentProvider', () => ({ useContent: () => ({ locale: 'en', isRefreshing: false }) }))
vi.mock('@/content/navigation', async (original) => ({
  ...(await original<typeof import('@/content/navigation')>()),
  useNavigation: () => [
    { id: 'work', label: 'Work', href: '/work', page: 'work', external: false },
    { id: 'writing', label: 'Writing', href: '/writing', page: 'writing', external: false },
    { id: 'about', label: 'About', href: '/about', page: 'about', external: false },
    { id: 'lab', label: 'Lab', href: '/lab/', page: 'lab', external: true, newTab: false },
    { id: 'repo', label: 'Repo', href: 'https://github.com/Noro97/norav', page: null, external: true, newTab: true },
  ],
}))

/** The browser's own Back, which goes round the menu. */
function Back() {
  const navigate = useNavigate()
  return (
    <button type="button" onClick={() => navigate(-1)}>
      back
    </button>
  )
}

/** The phone's panel at /work, reached from the front page, and open. */
async function openAtWork() {
  const user = userEvent.setup()
  render(
    <MemoryRouter initialEntries={['/', '/work']}>
      <Navigation />
      <Back />
    </MemoryRouter>,
  )
  const button = screen.getByRole('button', { expanded: false })
  await user.click(button)
  const panel = document.getElementById(button.getAttribute('aria-controls')!)!
  return { user, button, panel }
}

describe('Navigation', () => {
  it('lists every item, as the footer does, and the other language, named for a screen reader', () => {
    render(
      <MemoryRouter>
        <Navigation />
      </MemoryRouter>,
    )
    expect(screen.getByRole('link', { name: 'Work' })).toHaveAttribute('href', '/work')
    expect(screen.getByRole('link', { name: 'About' })).toHaveAttribute('href', '/about')
    expect(screen.getByRole('link', { name: 'Writing' })).toHaveAttribute('href', '/writing')
    expect(screen.getByRole('link', { name: 'RU, Русский' })).toHaveAttribute('hreflang', 'ru')
  })

  it("opens the phone's panel with the same items, and Escape closes it with focus back on the button", async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <Navigation />
      </MemoryRouter>,
    )
    const button = screen.getByRole('button', { expanded: false })
    await user.click(button)
    expect(button).toHaveAttribute('aria-expanded', 'true')
    const panel = document.getElementById(button.getAttribute('aria-controls')!)!
    expect(within(panel).getAllByRole('link').map((link) => link.textContent)).toEqual(['Work', 'Writing', 'About', 'Lab', 'Repo', 'RU, Русский'])
    within(panel).getByRole('link', { name: 'Work' }).focus()
    await user.keyboard('{Escape}')
    expect(document.getElementById(button.getAttribute('aria-controls')!)).toBeNull()
    expect(button).toHaveFocus()
  })

  it('stays closed when the reader comes back to the page it was opened on', async () => {
    const { user, button, panel } = await openAtWork()
    await user.click(within(panel).getByRole('link', { name: 'About' }))
    expect(button).toHaveAttribute('aria-expanded', 'false')
    await user.click(screen.getByRole('button', { name: 'back' }))
    expect(screen.getAllByRole('link', { name: 'Work' })[0]).toHaveAttribute('aria-current', 'page')
    expect(button).toHaveAttribute('aria-expanded', 'false')
  })

  it('closes on the browser’s Back, and stays closed on the way forward again', async () => {
    const { user, button } = await openAtWork()
    await user.click(screen.getByRole('button', { name: 'back' }))
    expect(button).toHaveAttribute('aria-expanded', 'false')
    await user.click(screen.getAllByRole('link', { name: 'Work' })[0]!)
    expect(button).toHaveAttribute('aria-expanded', 'false')
  })

  it('closes on the page the reader is already on, and on a link that leaves the app', async () => {
    const { user, button, panel } = await openAtWork()
    within(panel).getByRole('link', { name: 'Work' }).focus()
    await user.keyboard('{Enter}')
    expect(button).toHaveAttribute('aria-expanded', 'false')
    expect(button).toHaveFocus()
    await user.click(button)
    const again = document.getElementById(button.getAttribute('aria-controls')!)!
    const repo = within(again).getByRole('link', { name: 'Repo' })
    // jsdom can't open a page.
    repo.addEventListener('click', (event) => event.preventDefault())
    await user.click(repo)
    expect(button).toHaveAttribute('aria-expanded', 'false')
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

describe('the Lab item', () => {
  it.each(['/lab', '/lab/thermal'])('is the current page on %s, though the router has no page for it', (path) => {
    render(
      <MemoryRouter initialEntries={[path]}>
        <Navigation />
      </MemoryRouter>,
    )
    expect(screen.getByRole('link', { name: 'Lab' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: 'Work' })).not.toHaveAttribute('aria-current')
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
    for (const slug of ['lab', 'lab/thermal']) {
      const { unmount } = render(<LanguageSwitch slug={slug} locale="en" className="" />)
      expect(screen.getByRole('link', { name: 'RU, Русский' })).toHaveAttribute('href', '/ru')
      unmount()
    }
  })

  it('shows both languages as codes, the current one filled and not a link (owner, 2026-12-17)', () => {
    render(<LanguageSwitch slug="home" locale="ru" />)
    const group = screen.getByRole('link', { name: 'EN, English' }).parentElement!
    expect(group).toHaveTextContent('EN')
    expect(group).toHaveTextContent('RU')
    expect(screen.getByRole('link', { name: 'EN, English' })).toHaveAttribute('href', '/')
    expect(screen.queryByRole('link', { name: 'RU, Русский' })).toBeNull()
    expect(within(group).getByText(', Русский').parentElement).toHaveAttribute('aria-current', 'true')
  })
})

