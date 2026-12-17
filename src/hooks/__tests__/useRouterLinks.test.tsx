import { useRef } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation, useNavigationType } from 'react-router'
import { followed } from '@/test/followed'
import { loadedPageTransition, loadPageTransition } from '@/lib/load-page-transition'
import { preloadSections } from '@/content/blocks'
import { useRouterLinks } from '../useRouterLinks'

// The English copy, with the pages this app can draw. Anything else is the server's.
const section = (type: string) => [{ id: type, type, anchorId: null, content: {}, settings: {} }]
vi.mock('@/content/ContentProvider', () => ({
  useContent: () => ({
    locale: 'en',
    isPreview: false,
    snapshot: {
      pages: [
        { slug: 'about', blocks: section('about') },
        { slug: 'contact', blocks: section('contact_cta') },
        { slug: 'work/proof', blocks: section('case_study') },
        {
          slug: 'work',
          blocks: [
            { id: 'studies', type: 'work_index', anchorId: 'case-studies', content: {}, settings: {} },
            { id: 'demos', type: 'work_index', anchorId: 'demos', content: {}, settings: {} },
          ],
        },
      ],
      collections: {},
    },
  }),
}))

const { transitionTo } = vi.hoisted(() => ({
  transitionTo: vi.fn(({ go }: { go: () => void; title: Element | null }) => go()),
}))
vi.mock('@/lib/load-page-transition', () => ({
  loadPageTransition: vi.fn(() => Promise.resolve()),
  loadedPageTransition: vi.fn(() => ({ transitionTo, pageDrawn: vi.fn() })),
}))

vi.mock('@/content/blocks', () => ({
  preloadSections: vi.fn(() => Promise.resolve()),
}))

function Where() {
  const { pathname, search, hash } = useLocation()
  return (
    <>
      <p data-testid="where">{pathname + search + hash}</p>
      <p data-testid="how">{useNavigationType()}</p>
    </>
  )
}

function Page() {
  const ref = useRef<HTMLElement>(null)
  useRouterLinks(ref)
  return (
    <main ref={ref}>
      <a href="/contact">Book a call</a>
      <a href="/contact" target="_blank">New tab</a>
      <a href="https://github.com/Noro97">GitHub</a>
      <a href="mailto:hi@norav.dev">Mail</a>
      <a href="/lab/#thermal">Lab</a>
      <a href="/cv">CV</a>
      <a href="/ru/about">Русский</a>
      <h3>
        <a href="/work/proof">Proof App</a>
      </h3>
      <a href="/about">This page</a>
      <a href="/about#stack">The stack, here</a>
      <a href="/contact#email">The address</a>
      <a href="/work#demos">The demos</a>
      <a href="/.//contact">Doubled slash</a>
      <Where />
    </main>
  )
}

const renderAt = (address = '/about') =>
  render(
    <MemoryRouter initialEntries={[address]}>
      <Routes>
        <Route path="*" element={<Page />} />
      </Routes>
    </MemoryRouter>,
  )

/** MemoryRouter keeps its own address; the hook reads the window's, which is what a browser has. */
function at(address: string) {
  window.history.replaceState(null, '', address)
  return renderAt(address)
}

describe('useRouterLinks', () => {
  afterEach(() => {
    vi.mocked(transitionTo).mockClear()
    vi.mocked(loadPageTransition).mockClear()
    vi.mocked(preloadSections).mockClear()
    vi.unstubAllGlobals()
    window.history.replaceState(null, '', '/')
  })

  it('sends a plain link to a page of this site through the router', () => {
    at('/about')
    expect(followed(screen.getByText('Book a call'))).toBe(false)
    expect(screen.getByTestId('where')).toHaveTextContent('/contact')
  })

  it('routes a path that starts with two slashes as one on this site, not as another host (S30 review)', () => {
    at('/about')
    expect(followed(screen.getByText('Doubled slash'))).toBe(false)
    expect(screen.getByTestId('where')).toHaveTextContent(/^\/contact$/)
  })

  it('leaves new tabs, modified clicks, other sites and mail to the browser', () => {
    at('/about')
    for (const [label, init] of [
      ['New tab', {}],
      ['Book a call', { metaKey: true }],
      ['GitHub', {}],
      ['Mail', {}],
    ] as const) {
      fireEvent.click(screen.getByText(label), init)
      expect(screen.getByTestId('where')).toHaveTextContent('/about')
    }
  })

  it("leaves what this app can't draw to the server: the Lab's rewrite, the CV's redirect, the other language", () => {
    at('/about')
    for (const label of ['Lab', 'CV', 'Русский']) {
      expect(followed(screen.getByText(label))).toBe(true)
      expect(screen.getByTestId('where')).toHaveTextContent('/about')
    }
  })

  it("moves to another page in a transition, with the heading the link titles and the next page's sections", () => {
    at('/about')
    fireEvent.click(screen.getByText('Proof App'))
    expect(transitionTo).toHaveBeenCalledTimes(1)
    const [{ title }] = vi.mocked(transitionTo).mock.calls[0]!
    expect(title).toBe(screen.getByRole('heading', { name: 'Proof App' }))
    expect(preloadSections).toHaveBeenCalledWith(['case_study'])
    expect(screen.getByTestId('where')).toHaveTextContent('/work/proof')
  })

  it('navigates without a transition when the transition code has not arrived', () => {
    at('/about')
    vi.mocked(loadedPageTransition).mockReturnValueOnce(undefined)
    fireEvent.click(screen.getByText('Proof App'))
    expect(transitionTo).not.toHaveBeenCalled()
    expect(screen.getByTestId('where')).toHaveTextContent('/work/proof')
  })

  it("gives a link that isn't a heading's text no title to move", () => {
    at('/about')
    fireEvent.click(screen.getByText('Book a call'))
    expect(vi.mocked(transitionTo).mock.calls[0]![0].title).toBeNull()
  })

  it('goes to the top of the page the reader is on without a transition or a second history entry', () => {
    at('/about')
    expect(followed(screen.getByText('This page'))).toBe(false)
    expect(transitionTo).not.toHaveBeenCalled()
    expect(screen.getByTestId('where')).toHaveTextContent('/about')
    expect(screen.getByTestId('how')).toHaveTextContent('REPLACE')
  })

  it("leaves a fragment on the page the reader is on to the browser, and lands at another page's top", () => {
    at('/about')
    expect(followed(screen.getByText('The stack, here'))).toBe(true)
    fireEvent.click(screen.getByText('The address'))
    expect(screen.getByTestId('where').textContent).toBe('/contact')
    expect(screen.getByTestId('how')).toHaveTextContent('PUSH')
  })

  it('keeps a fragment that names a section of the next page, so the reader lands on it (S30)', () => {
    at('/about')
    expect(followed(screen.getByText('The demos'))).toBe(false)
    expect(screen.getByTestId('where').textContent).toBe('/work#demos')
    expect(screen.getByTestId('how')).toHaveTextContent('PUSH')
  })

  it('routes a link to a section of the page the reader is on, which the browser has no id to jump to', () => {
    at('/work')
    expect(followed(screen.getByText('The demos'))).toBe(false)
    expect(screen.getByTestId('where').textContent).toBe('/work#demos')
    expect(transitionTo).not.toHaveBeenCalled()
  })

  it('carries a preview key beside the section', () => {
    at('/about#preview=abc')
    fireEvent.click(screen.getByText('The demos'))
    expect(screen.getByTestId('where').textContent).toBe('/work#demos&preview=abc')
  })

  it("waits for the page's sections before landing on one, when there is no transition", async () => {
    at('/about')
    vi.mocked(loadedPageTransition).mockReturnValueOnce(undefined)
    let drawn = () => {}
    vi.mocked(preloadSections).mockReturnValueOnce(new Promise<void>((resolve) => (drawn = resolve)))
    fireEvent.click(screen.getByText('The demos'))
    expect(screen.getByTestId('where').textContent).toBe('/about')
    drawn()
    await waitFor(() => expect(screen.getByTestId('where').textContent).toBe('/work#demos'))
  })

  it('carries a preview key from page to page, so a reload still shows the draft', () => {
    at('/about#preview=abc')
    fireEvent.click(screen.getByText('Book a call'))
    expect(screen.getByTestId('where')).toHaveTextContent('/contact#preview=abc')
  })

  it("fetches the next page's sections and the transition when a link is pointed at, focused or touched", () => {
    at('/about')
    fireEvent.pointerOver(screen.getByText('Book a call'))
    expect(preloadSections).toHaveBeenLastCalledWith(['contact_cta'])
    expect(loadPageTransition).toHaveBeenCalled()
    fireEvent.focusIn(screen.getByText('Proof App'))
    expect(preloadSections).toHaveBeenLastCalledWith(['case_study'])
    fireEvent.touchStart(screen.getByText('Book a call'))
    expect(preloadSections).toHaveBeenCalledTimes(3)
  })

  it("fetches nothing ahead for links the server answers, or when the reader's device asks to save data", () => {
    at('/about')
    fireEvent.pointerOver(screen.getByText('Lab'))
    fireEvent.pointerOver(screen.getByText('GitHub'))
    expect(preloadSections).not.toHaveBeenCalled()
    vi.stubGlobal('navigator', { ...navigator, connection: { saveData: true } })
    fireEvent.pointerOver(screen.getByText('Book a call'))
    expect(preloadSections).not.toHaveBeenCalled()
    expect(loadPageTransition).not.toHaveBeenCalled()
  })
})
