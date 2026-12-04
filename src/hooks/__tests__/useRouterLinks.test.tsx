import { useRef } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { followed } from '@/test/followed'
import { useRouterLinks } from '../useRouterLinks'

// The English copy, with the pages this app can draw. Anything else is the server's.
const section = [{ id: 's', type: 'hero', anchorId: null, content: {}, settings: {} }]
vi.mock('@/content/ContentProvider', () => ({
  useContent: () => ({
    locale: 'en',
    isPreview: false,
    snapshot: {
      pages: [
        { slug: 'about', blocks: section },
        { slug: 'contact', blocks: section },
      ],
      collections: {},
    },
  }),
}))

function Where() {
  return <p data-testid="where">{useLocation().pathname}</p>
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
      <Where />
    </main>
  )
}

const renderAt = () =>
  render(
    <MemoryRouter initialEntries={['/about']}>
      <Routes>
        <Route path="*" element={<Page />} />
      </Routes>
    </MemoryRouter>,
  )

describe('useRouterLinks', () => {
  it('sends a plain link to a page of this site through the router', () => {
    renderAt()
    expect(followed(screen.getByText('Book a call'))).toBe(false)
    expect(screen.getByTestId('where')).toHaveTextContent('/contact')
  })

  it('leaves new tabs, modified clicks, other sites and mail to the browser', () => {
    renderAt()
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
    renderAt()
    for (const label of ['Lab', 'CV', 'Русский']) {
      expect(followed(screen.getByText(label))).toBe(true)
      expect(screen.getByTestId('where')).toHaveTextContent('/about')
    }
  })
})
