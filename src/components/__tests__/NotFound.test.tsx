import { render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Snapshot } from '@norav/content-schema'
import en from '@/content/snapshot.en.json'
import ru from '@/content/snapshot.ru.json'
import { applySeo, forgetShellDefaults } from '@/content/PageHead'
import { NOT_FOUND_PATH } from '@/content/routing'
import { NotFound } from '../NotFound'

const useContent = vi.hoisted(() => vi.fn())
vi.mock('@/content/ContentProvider', () => ({ useContent }))
vi.mock('@/content/navigation', () => ({
  useNavigation: () => [
    { id: 'work', label: 'Work', href: '/work', page: 'work', external: false, placement: 'both' },
    { id: 'about', label: 'About', href: '/about', page: 'about', external: false, placement: 'both' },
    { id: 'contact', label: 'Contact', href: '/contact', page: 'contact', external: false, placement: 'both' },
  ],
}))

function renderAt(path: string, locale: 'en' | 'ru' = 'en') {
  useContent.mockReturnValue({ locale, isPreview: false, snapshot: (locale === 'en' ? en : ru) as unknown as Snapshot })
  return render(
    <MemoryRouter initialEntries={[path]}>
      <NotFound />
    </MemoryRouter>,
  )
}

const deadEnd = () => document.querySelector('[data-dead-end]')

describe('NotFound', () => {
  it('maps every published page as a link, as 404.html is built', () => {
    renderAt(NOT_FOUND_PATH)
    const map = screen.getAllByRole('list')[0]!
    for (const [name, href] of [
      ['Work', '/work'],
      ['Yerkir Real Estate', '/work/yerkir'],
      ['About', '/about'],
      ['Contact', '/contact'],
    ]) {
      expect(within(map).getByRole('link', { name: new RegExp(`^${name}`) })).toHaveAttribute('href', href)
    }
    expect(deadEnd()).toBeNull()
  })

  it('hangs the case studies under Work and the post under Writing', () => {
    renderAt(NOT_FOUND_PATH)
    const work = screen.getByRole('link', { name: /^Work/ }).closest('li')!
    expect(within(work).getByRole('link', { name: /^Nova Prism/ })).toBeInTheDocument()
    const writing = screen.getByRole('link', { name: /^Writing/ }).closest('li')!
    expect(within(writing).getAllByRole('link')).toHaveLength(2)
  })

  it('draws the address the reader asked for as a dead end under the page it was nearest to', () => {
    renderAt('/work/yerkiir')
    const yerkir = screen.getByRole('link', { name: /^Yerkir Real Estate/ }).closest('li')!
    expect(deadEnd()).toHaveTextContent('/work/yerkiir')
    expect(yerkir).toContainElement(deadEnd() as HTMLElement)
    expect(deadEnd()).toHaveAttribute('aria-hidden', 'true')
  })

  it('maps the Russian pages at their Russian addresses', () => {
    renderAt('/ru/rabota', 'ru')
    expect(screen.getByRole('link', { name: /^Работы/ })).toHaveAttribute('href', '/ru/work')
    expect(screen.getByRole('link', { name: /^Yerkir Real Estate/ })).toHaveAttribute('href', '/ru/work/yerkir')
    expect(deadEnd()).toHaveTextContent('/ru/rabota')
  })
})

describe('NotFound, in the tab and to a screen reader', () => {
  beforeEach(() => {
    forgetShellDefaults()
    document.documentElement.lang = 'en'
    document.head.innerHTML = '<title>The site</title><meta name="description" content="The site." />'
  })

  it.each([
    ['en', '/nope'],
    ['ru', '/ru/nope'],
  ] as const)('speaks the page’s language, %s, and says in the tab that there is no such page', (locale, path) => {
    renderAt(path, locale)
    expect(document.documentElement.lang).toBe(locale)
    expect(document.title).toBe('notFound.title')
  })

  it('drops the title and the words of the page the reader came from', () => {
    applySeo({ title: 'About', description: 'About me.' })
    renderAt('/nope')
    expect(document.title).toBe('notFound.title')
    expect(document.querySelector('meta[name="description"]')).toHaveAttribute('content', 'The site.')
  })

  it('keeps the site’s own title for the next page that says none', () => {
    renderAt('/nope').unmount()
    applySeo({})
    expect(document.title).toBe('The site')
  })
})

describe('NotFound, at an address the CMS redirects', () => {
  const replace = vi.fn()
  const original = window.location

  afterEach(() => {
    replace.mockReset()
    Object.defineProperty(window, 'location', { configurable: true, value: original })
  })

  function renderRedirected(path: string, redirects: Snapshot['redirects'], locale: 'en' | 'ru' = 'en') {
    Object.defineProperty(window, 'location', { configurable: true, value: { ...original, replace } })
    const base = (locale === 'en' ? en : ru) as unknown as Snapshot
    useContent.mockReturnValue({ locale, isPreview: false, snapshot: { ...base, redirects } })
    return render(
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/work/yerkir" element={<p>the case study</p>} />
          <Route path="/ru/work/yerkir" element={<p>the case study in Russian</p>} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </MemoryRouter>,
    )
  }

  it('draws nothing and moves on through the router when the app draws the target', async () => {
    const { container } = renderRedirected('/old', [{ from: '/old', to: '/work/yerkir', permanent: true }])
    expect(await screen.findByText('the case study')).toBeInTheDocument()
    expect(container).not.toHaveTextContent('404')
    expect(replace).not.toHaveBeenCalled()
  })

  it('tolerates a trailing slash on the address', async () => {
    renderRedirected('/old/', [{ from: '/old', to: '/work/yerkir', permanent: false }])
    expect(await screen.findByText('the case study')).toBeInTheDocument()
  })

  it('follows a Russian redirect to the Russian page', async () => {
    renderRedirected('/ru/old', [{ from: '/ru/old', to: '/ru/work/yerkir', permanent: true }], 'ru')
    expect(await screen.findByText('the case study in Russian')).toBeInTheDocument()
  })

  it('loads a target the app does not draw, such as the CV or another site', async () => {
    const { container, unmount } = renderRedirected('/old', [{ from: '/old', to: '/cv', permanent: false }])
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/cv'))
    expect(container).toBeEmptyDOMElement()
    unmount()
    renderRedirected('/old', [{ from: '/old', to: 'https://example.com/new', permanent: false }])
    await waitFor(() => expect(replace).toHaveBeenLastCalledWith('https://example.com/new'))
  })

  it('never follows a target that is not a site path or https', () => {
    for (const to of ['javascript:alert(1)', '//evil.example', 'http://example.com']) {
      const { unmount } = renderRedirected('/old', [{ from: '/old', to, permanent: true }])
      expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument()
      unmount()
    }
    expect(replace).not.toHaveBeenCalled()
  })

  it('draws the not-found page for an address nothing redirects', () => {
    renderRedirected('/elsewhere', [{ from: '/old', to: '/work/proof', permanent: true }])
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument()
    expect(deadEnd()).toHaveTextContent('/elsewhere')
    expect(replace).not.toHaveBeenCalled()
  })
})
